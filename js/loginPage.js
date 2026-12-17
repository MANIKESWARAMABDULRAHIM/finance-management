/**
 * Login Page Entry Module (login.html)
 */

import { initThemeToggle } from './theme.js';
import { loginUser, getActiveSession } from './auth.js';
import { setFeedback } from './utils.js';

function initLoginPage() {
    initThemeToggle();

    // If user already holds an active SessionStorage session, redirect to dashboard
    const activeSession = getActiveSession();
    if (activeSession && activeSession.email) {
        window.location.replace('dashboard.html');
        return;
    }

    const loginForm = document.getElementById('loginForm');
    const loginEmail = document.getElementById('loginEmail');
    const loginPassword = document.getElementById('loginPassword');
    const loginFeedback = document.getElementById('loginFeedback');

    // Never leave prefilled or browser-cached password text in the field
    loginPassword.value = '';
    loginPassword.type = 'password';

    // Show notice & prefill email only (never password) if redirected from registration
    const params = new URLSearchParams(window.location.search);
    if (params.get('registered') === '1') {
        const prefill = params.get('email');
        if (prefill) {
            loginEmail.value = prefill;
        }
        setFeedback(
            loginFeedback,
            'Registration successful. Please sign in with your credentials.',
            'success'
        );
    } else {
        loginEmail.value = '';
        if (params.get('auth') === 'required') {
            setFeedback(
                loginFeedback,
                'Please sign in to access the protected UDYVEXA SmartFinance dashboard.',
                'error'
            );
        }
    }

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

    loginForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        setFeedback(loginFeedback, '');

        const result = await loginUser({
            email: loginEmail.value,
            password: loginPassword.value
        });

        if (!result.ok) {
            setFeedback(loginFeedback, result.error, 'error');
            return;
        }

        setFeedback(loginFeedback, 'Login successful! Opening dashboard...', 'success');
        loginForm.reset();
        window.location.replace('dashboard.html');
    });
}

initLoginPage();
