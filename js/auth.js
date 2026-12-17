/**
 * Authentication and Session Guard module.
 * Educational frontend demo using LocalStorage for registered accounts and SessionStorage
 * for active login sessions. Never claim browser-side password storage is production-secure.
 */

import {
    STORAGE_KEYS,
    readLocalJSON,
    writeLocalJSON,
    readSessionJSON,
    writeSessionJSON
} from './storage.js';
import { generateSalt, hashPassword, isValidEmail, generateId } from './utils.js';

function getStoredUsers() {
    const users = readLocalJSON(STORAGE_KEYS.USERS, []);
    return Array.isArray(users) ? users : [];
}

function saveStoredUsers(users) {
    return writeLocalJSON(STORAGE_KEYS.USERS, users);
}

export function getActiveSession() {
    const profile = readSessionJSON(STORAGE_KEYS.SESSION_PROFILE, null);
    if (profile && profile.email && profile.sessionToken) {
        const users = getStoredUsers();
        const exists = users.some((u) => u.email === String(profile.email).toLowerCase());
        if (exists) {
            return profile;
        }
        clearActiveSession();
        return null;
    }
    return null;
}

export function clearActiveSession() {
    try {
        sessionStorage.removeItem(STORAGE_KEYS.SESSION_USER);
        sessionStorage.removeItem(STORAGE_KEYS.SESSION_PROFILE);
    } catch (error) {
        console.warn('Unable to clear sessionStorage:', error);
    }
}

function setActiveSession(user) {
    const sessionProfile = {
        id: user.id,
        name: user.name,
        email: user.email,
        sessionToken: generateSalt(16),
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
 * Protects authenticated pages against unauthenticated access and browser Back/Forward cache.
 */
export function requireAuthSession(redirectUrl = 'login.html') {
    const session = getActiveSession();
    if (!session || !session.email) {
        window.location.replace(redirectUrl);
        return null;
    }
    return session;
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

    const users = getStoredUsers();
    const duplicate = users.find((u) => u.email === cleanEmail);
    if (duplicate) {
        return { ok: false, error: 'An account with this email is already registered.' };
    }

    const salt = generateSalt();
    const passwordHash = await hashPassword(rawPassword, salt);

    const newUser = {
        id: generateId(),
        name: cleanName,
        email: cleanEmail,
        salt,
        passwordHash,
        createdAt: new Date().toISOString()
    };

    users.push(newUser);
    const saved = saveStoredUsers(users);
    if (!saved) {
        return { ok: false, error: 'Unable to save registration details to LocalStorage.' };
    }

    return { ok: true, email: cleanEmail, name: cleanName };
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

    const users = getStoredUsers();
    const matched = users.find((u) => u.email === cleanEmail);

    if (!matched) {
        return {
            ok: false,
            error: 'No registered account found for this email. Please register first.'
        };
    }

    const candidateHash = await hashPassword(rawPassword, matched.salt);
    if (candidateHash !== matched.passwordHash) {
        return { ok: false, error: 'Invalid email or password.' };
    }

    const session = setActiveSession(matched);
    return { ok: true, user: session };
}
