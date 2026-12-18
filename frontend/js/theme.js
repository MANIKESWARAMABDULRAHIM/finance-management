/**
 * Theme management module shared across Landing, Login, Registration, and Dashboard pages.
 */

import { loadTheme, saveTheme } from './storage.js';

export function applyTheme(theme) {
    const normalized = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', normalized);

    const toggleBtn = document.getElementById('themeToggleBtn');
    const toggleLabel = document.getElementById('themeToggleLabel');

    if (toggleLabel) {
        toggleLabel.textContent = normalized === 'dark' ? 'Light' : 'Dark';
    }
    if (toggleBtn) {
        toggleBtn.setAttribute(
            'aria-label',
            normalized === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'
        );
    }

    saveTheme(normalized);
    return normalized;
}

export function initThemeToggle() {
    let current = applyTheme(loadTheme());
    const toggleBtn = document.getElementById('themeToggleBtn');
    if (toggleBtn) {
        toggleBtn.addEventListener('click', () => {
            current = applyTheme(current === 'dark' ? 'light' : 'dark');
        });
    }
    return current;
}
