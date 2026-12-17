/**
 * Public Landing Page Entry Module (index.html)
 */

import { initThemeToggle } from './theme.js';
import { isValidEmail, setFeedback } from './utils.js';

function initLanding() {
    initThemeToggle();

    const menuToggle = document.getElementById('publicMenuToggle');
    const navMenu = document.getElementById('publicNavMenu');

    if (menuToggle && navMenu) {
        menuToggle.addEventListener('click', () => {
            const isOpen = navMenu.classList.toggle('is-open');
            menuToggle.setAttribute('aria-expanded', String(isOpen));
        });

        navMenu.querySelectorAll('a').forEach((link) => {
            link.addEventListener('click', () => {
                navMenu.classList.remove('is-open');
                menuToggle.setAttribute('aria-expanded', 'false');
            });
        });
    }

    const contactForm = document.getElementById('contactForm');
    const contactName = document.getElementById('contactName');
    const contactEmail = document.getElementById('contactEmail');
    const contactMessage = document.getElementById('contactMessage');
    const contactFeedback = document.getElementById('contactFeedback');

    if (contactForm) {
        contactForm.addEventListener('submit', (event) => {
            event.preventDefault();
            setFeedback(contactFeedback, '');

            const name = contactName.value.trim();
            const email = contactEmail.value.trim();
            const message = contactMessage.value.trim();

            if (name.length < 2 || !isValidEmail(email) || message.length < 5) {
                setFeedback(
                    contactFeedback,
                    'Please enter your name, a valid email address, and a brief message.',
                    'error'
                );
                return;
            }

            contactForm.reset();
            setFeedback(
                contactFeedback,
                'Thank you. Your inquiry has been recorded in this frontend demonstration.',
                'success'
            );
        });
    }
}

initLanding();
