/**
 * External API integration using Fetch API, async/await, Promises, and try/catch.
 * Fetches live INR exchange rates from Open Exchange Rates (open.er-api.com) with timeout
 * and SessionStorage caching, plus graceful offline/network failure handling.
 */

import { STORAGE_KEYS, readSessionJSON, writeSessionJSON } from './storage.js';

const FX_API_URL = 'https://open.er-api.com/v6/latest/INR';
const CACHE_TTL_MS = 30 * 60 * 1000; // 30 minutes
const TARGET_CURRENCIES = ['USD', 'EUR', 'GBP', 'AED', 'SGD', 'JPY'];

function fetchWithTimeout(url, timeoutMs = 6000) {
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const fetchPromise = fetch(url, controller ? { signal: controller.signal } : undefined);

    const timeoutPromise = new Promise((_, reject) => {
        setTimeout(() => {
            if (controller) controller.abort();
            reject(new Error('Request timed out while contacting the exchange rate service.'));
        }, timeoutMs);
    });

    return Promise.race([fetchPromise, timeoutPromise]);
}

export function getCachedExchangeRates() {
    const cached = readSessionJSON(STORAGE_KEYS.EXCHANGE_CACHE, null);
    if (!cached || !cached.rates || !cached.fetchedAt) return null;
    return cached;
}

export async function fetchLiveExchangeRates({ forceRefresh = false } = {}) {
    const cached = getCachedExchangeRates();
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
        return {
            ok: true,
            source: 'session-cache',
            rates: cached.rates,
            updatedUtc: cached.updatedUtc
        };
    }

    try {
        const response = await fetchWithTimeout(FX_API_URL, 6000);
        if (!response.ok) {
            throw new Error(`Exchange API returned HTTP ${response.status}`);
        }

        const payload = await response.json();
        if (!payload || payload.result !== 'success' || !payload.rates) {
            throw new Error('Unexpected response format from exchange rate API.');
        }

        const selectedRates = {};
        TARGET_CURRENCIES.forEach((code) => {
            if (Number.isFinite(Number(payload.rates[code]))) {
                selectedRates[code] = Number(payload.rates[code]);
            }
        });

        const cacheRecord = {
            rates: selectedRates,
            updatedUtc: payload.time_last_update_utc || new Date().toUTCString(),
            fetchedAt: Date.now()
        };

        writeSessionJSON(STORAGE_KEYS.EXCHANGE_CACHE, cacheRecord);

        return {
            ok: true,
            source: 'live-api',
            rates: selectedRates,
            updatedUtc: cacheRecord.updatedUtc
        };
    } catch (error) {
        return {
            ok: false,
            error: error instanceof Error ? error.message : 'Unable to fetch live exchange rates.',
            cachedRates: cached ? cached.rates : null,
            updatedUtc: cached ? cached.updatedUtc : null
        };
    }
}
