/**
 * Registration Page Entry Module (register.html)
 */

import { initThemeToggle } from './theme.js';
import { registerUser, getActiveSession } from './auth.js';
import { setFeedback } from './utils.js';

function initRegisterPage() {
    initThemeToggle();

    const activeSession = getActiveSession();
    if (activeSession && activeSession.email) {
        window.location.replace('dashboard.html');
        return;
    }

    const registerForm = document.getElementById('registerForm');
    const regName = document.getElementById('regName');
    const regEmail = document.getElementById('regEmail');
    const regPassword = document.getElementById('regPassword');
    const regConfirmPassword = document.getElementById('regConfirmPassword');
    const registerFeedback = document.getElementById('registerFeedback');

    document.querySelectorAll('[data-toggle-password]').forEach((btn) => {
        btn.addEventListener('click', () => {
            const target = document.getElementById(btn.dataset.togglePassword);
            if (!target) return;
            const hidden = target.type === 'password';
            target.type = hidden ? 'text' : 'password';
            btn.textContent = hidden ? 'Hide' : 'Show';
            btn.setAttribute('aria-label', hidden ? 'Hide password' : 'Show password');
        });
    });

    registerForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        setFeedback(registerFeedback, '');

        const result = await registerUser({
            name: regName.value,
            email: regEmail.value,
            password: regPassword.value,
            confirmPassword: regConfirmPassword.value
        });

        if (!result.ok) {
            setFeedback(registerFeedback, result.error, 'error');
            return;
        }

        registerForm.reset();
        setFeedback(
            registerFeedback,
            'Registration successful! Redirecting to login page...',
            'success'
        );

        const targetUrl = `login.html?registered=1&email=${encodeURIComponent(result.email)}`;
        setTimeout(() => {
            window.location.replace(targetUrl);
        }, 700);
    });
}

initRegisterPage();
