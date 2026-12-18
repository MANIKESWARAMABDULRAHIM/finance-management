/**
 * Authentication and Session Guard module backed by NestJS + MongoDB Atlas JWT API
 * with SessionStorage session state.
 */

import {
    STORAGE_KEYS,
    readSessionJSON,
    writeSessionJSON
} from './storage.js';
import { isValidEmail } from './utils.js';
import { apiRequest, getAuthToken, setAuthToken } from './apiClient.js';

export function getActiveSession() {
    const profile = readSessionJSON(STORAGE_KEYS.SESSION_PROFILE, null);
    const token = getAuthToken();
    if (profile && profile.email && token) {
        return profile;
    }
    return null;
}

export async function clearActiveSession() {
    try {
        await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
        // Proceed with clearing client session state even if network fails
    } finally {
        setAuthToken('');
        try {
            sessionStorage.removeItem(STORAGE_KEYS.SESSION_USER);
            sessionStorage.removeItem(STORAGE_KEYS.SESSION_PROFILE);
        } catch (error) {
            console.warn('Unable to clear sessionStorage:', error);
        }
    }
}

function setActiveSession(user, accessToken) {
    if (accessToken) {
        setAuthToken(accessToken);
    }
    const sessionProfile = {
        id: user.id || user._id,
        name: user.name,
        email: user.email,
        loggedInAt: new Date().toISOString()
    };
    try {
        sessionStorage.setItem(STORAGE_KEYS.SESSION_USER, user.email);
    } catch {
        // Fallback managed by JSON session storage below
    }
    writeSessionJSON(STORAGE_KEYS.SESSION_PROFILE, sessionProfile);
    return sessionProfile;
}

/**
 * Synchronous guard against unauthenticated visits and Back/Forward cache.
 */
export function requireAuthSession(redirectUrl = 'login.html?auth=required') {
    const session = getActiveSession();
    if (!session || !session.email) {
        window.location.replace(redirectUrl);
        return null;
    }
    return session;
}

/**
 * Verifies the active JWT session live with GET /api/auth/me.
 */
export async function verifyAuthSession(redirectUrl = 'login.html?auth=required') {
    const localSession = getActiveSession();
    if (!localSession) {
        window.location.replace(redirectUrl);
        return null;
    }
    try {
        const user = await apiRequest('/auth/me');
        return setActiveSession(user, getAuthToken());
    } catch (err) {
        if (err && err.status === 401) {
            await clearActiveSession();
            window.location.replace(redirectUrl);
            return null;
        }
        throw err;
    }
}

export async function verifyPublicRedirect(dashboardUrl = 'dashboard.html') {
    const localSession = getActiveSession();
    if (!localSession) return false;
    try {
        await apiRequest('/auth/me');
        window.location.replace(dashboardUrl);
        return true;
    } catch {
        await clearActiveSession();
        return false;
    }
}

export async function registerUser({ name, email, password, confirmPassword }) {
    const cleanName = String(name || '').trim();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');
    const rawConfirm = String(confirmPassword || '');

    if (cleanName.length < 2) {
        return { ok: false, error: 'Full name must be at least 2 characters.' };
    }
    if (!isValidEmail(cleanEmail)) {
        return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (rawPassword.length < 6) {
        return { ok: false, error: 'Password must contain at least 6 characters.' };
    }
    if (rawPassword !== rawConfirm) {
        return { ok: false, error: 'Passwords do not match. Please confirm your password.' };
    }

    try {
        const res = await apiRequest('/auth/register', {
            method: 'POST',
            body: {
                name: cleanName,
                email: cleanEmail,
                password: rawPassword,
                confirmPassword: rawConfirm
            }
        });
        return {
            ok: true,
            email: (res && res.user && res.user.email) || cleanEmail,
            name: (res && res.user && res.user.name) || cleanName
        };
    } catch (err) {
        return { ok: false, error: err.message || 'Unable to register account.' };
    }
}

export async function loginUser({ email, password }) {
    const cleanEmail = String(email || '').trim().toLowerCase();
    const rawPassword = String(password || '');

    if (!isValidEmail(cleanEmail)) {
        return { ok: false, error: 'Please enter a valid email address.' };
    }
    if (!rawPassword) {
        return { ok: false, error: 'Please enter your password.' };
    }

    try {
        const data = await apiRequest('/auth/login', {
            method: 'POST',
            body: {
                email: cleanEmail,
                password: rawPassword
            }
        });
        const session = setActiveSession(data.user, data.accessToken);
        return { ok: true, user: session };
    } catch (err) {
        return { ok: false, error: err.message || 'Invalid email or password.' };
    }
}
