/**
 * Persistence layer wrapping LocalStorage and SessionStorage with per-user
 * record isolation and try/catch error boundaries.
 */

export const STORAGE_KEYS = {
    USERS: 'smartfinance_users',
    THEME: 'smartfinance_theme',
    SESSION_USER: 'loggedInUser',
    SESSION_PROFILE: 'smartfinance_session_profile',
    EXCHANGE_CACHE: 'smartfinance_fx_cache'
};

let activeUserScope = '';

export function setStorageUserScope(email) {
    activeUserScope = String(email || '').trim().toLowerCase();
}

function scopedKey(baseName) {
    if (!activeUserScope) {
        return `udyvexa_guest_${baseName}`;
    }
    return `udyvexa_${activeUserScope}_${baseName}`;
}

export function clearCurrentUserFinanceData() {
    if (!activeUserScope) return false;
    try {
        localStorage.removeItem(scopedKey('incomes'));
        localStorage.removeItem(scopedKey('expenses'));
        localStorage.removeItem(scopedKey('budgets'));
        localStorage.removeItem(scopedKey('savings_goals'));
        return true;
    } catch (error) {
        console.error('Failed to clear user finance data:', error);
        return false;
    }
}

export function readLocalJSON(key, fallback) {
    try {
        const raw = localStorage.getItem(key);
        if (raw === null || raw === '') return fallback;
        const parsed = JSON.parse(raw);
        return parsed ?? fallback;
    } catch (error) {
        console.warn(`Failed to parse localStorage key "${key}":`, error);
        return fallback;
    }
}

export function writeLocalJSON(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error(`Failed to save localStorage key "${key}":`, error);
        return false;
    }
}

export function readSessionJSON(key, fallback) {
    try {
        const raw = sessionStorage.getItem(key);
        if (raw === null || raw === '') return fallback;
        return JSON.parse(raw);
    } catch (error) {
        console.warn(`Failed to parse sessionStorage key "${key}":`, error);
        return fallback;
    }
}

export function writeSessionJSON(key, value) {
    try {
        sessionStorage.setItem(key, JSON.stringify(value));
        return true;
    } catch (error) {
        console.error(`Failed to save sessionStorage key "${key}":`, error);
        return false;
    }
}

export function loadIncomes() {
    if (!activeUserScope) return [];
    const data = readLocalJSON(scopedKey('incomes'), []);
    return Array.isArray(data) ? data : [];
}

export function saveIncomes(incomes) {
    if (!activeUserScope) return false;
    return writeLocalJSON(scopedKey('incomes'), incomes);
}

export function loadExpenses() {
    if (!activeUserScope) return [];
    const data = readLocalJSON(scopedKey('expenses'), []);
    return Array.isArray(data) ? data : [];
}

export function saveExpenses(expenses) {
    if (!activeUserScope) return false;
    return writeLocalJSON(scopedKey('expenses'), expenses);
}

export function loadBudgets() {
    if (!activeUserScope) return {};
    const data = readLocalJSON(scopedKey('budgets'), {});
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
}

export function saveBudgets(budgets) {
    if (!activeUserScope) return false;
    return writeLocalJSON(scopedKey('budgets'), budgets);
}

export function loadSavingsGoals() {
    if (!activeUserScope) return [];
    const data = readLocalJSON(scopedKey('savings_goals'), []);
    return Array.isArray(data) ? data : [];
}

export function saveSavingsGoals(goals) {
    if (!activeUserScope) return false;
    return writeLocalJSON(scopedKey('savings_goals'), goals);
}

export function loadTheme() {
    try {
        const saved = localStorage.getItem(STORAGE_KEYS.THEME);
        return saved === 'dark' ? 'dark' : 'light';
    } catch {
        return 'light';
    }
}

export function saveTheme(theme) {
    try {
        localStorage.setItem(STORAGE_KEYS.THEME, theme);
        return true;
    } catch {
        return false;
    }
}
