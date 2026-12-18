/**
 * Public Landing Page Entry Module (index.html)
 */

import { initThemeToggle } from './theme.js';
import { isValidEmail, setFeedback } from './utils.js';

const CONTACT_RECIPIENT = '22jr1a05b7@gmail.com';
const FORMSUBMIT_ENDPOINT = `https://formsubmit.co/ajax/${CONTACT_RECIPIENT}`;

function buildMailtoHref({ name, email, message }) {
    const subject = `UDYVEXA SmartFinance Inquiry from ${name}`;
    const body = `Name: ${name}\nSender Email: ${email}\n\nMessage:\n${message}`;
    return `mailto:${CONTACT_RECIPIENT}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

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
    const contactMailtoFallback = document.getElementById('contactMailtoFallback');
    const contactSubmitBtn = document.getElementById('contactSubmitBtn');

    if (contactForm) {
        contactForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            setFeedback(contactFeedback, '');
            if (contactMailtoFallback) {
                contactMailtoFallback.hidden = true;
                contactMailtoFallback.innerHTML = '';
            }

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

            const mailtoUrl = buildMailtoHref({ name, email, message });

            if (contactSubmitBtn) {
                contactSubmitBtn.disabled = true;
                contactSubmitBtn.textContent = 'Sending...';
            }

            try {
                const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
                const timer = setTimeout(() => {
                    if (controller) controller.abort();
                }, 6000);

                const response = await fetch(FORMSUBMIT_ENDPOINT, {
                    method: 'POST',
                    signal: controller ? controller.signal : undefined,
                    headers: {
                        'Content-Type': 'application/json',
                        Accept: 'application/json'
                    },
                    body: JSON.stringify({
                        name,
                        email,
                        _replyto: email,
                        _subject: `UDYVEXA SmartFinance Inquiry from ${name}`,
                        message
                    })
                });
                clearTimeout(timer);

                const result = await response.json().catch(() => null);
                const sent = response.ok && result && (result.success === true || result.success === 'true');

                if (!sent) {
                    throw new Error(
                        (result && result.message) || `Email relay returned status ${response.status}`
                    );
                }

                contactForm.reset();
                setFeedback(
                    contactFeedback,
                    `Message sent to ${CONTACT_RECIPIENT}! Replies will go to ${email}. (Check ${CONTACT_RECIPIENT} once to activate FormSubmit on first use.)`,
                    'success'
                );
            } catch {
                setFeedback(
                    contactFeedback,
                    `Direct web relay is unavailable here. Click below to send directly from your email app to ${CONTACT_RECIPIENT}:`,
                    'error'
                );
                if (contactMailtoFallback) {
                    const gmailUrl = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(
                        CONTACT_RECIPIENT
                    )}&su=${encodeURIComponent(`UDYVEXA SmartFinance Inquiry from ${name}`)}&body=${encodeURIComponent(
                        `Name: ${name}\nSender Email: ${email}\n\nMessage:\n${message}`
                    )}`;

                    const gmailLink = document.createElement('a');
                    gmailLink.href = gmailUrl;
                    gmailLink.target = '_blank';
                    gmailLink.rel = 'noopener noreferrer';
                    gmailLink.className = 'btn btn-primary btn-sm';
                    gmailLink.textContent = 'Open Gmail to Send';
                    gmailLink.addEventListener('click', () => contactForm.reset());

                    const link = document.createElement('a');
                    link.href = mailtoUrl;
                    link.className = 'btn btn-outline btn-sm';
                    link.textContent = `Open Email App`;
                    link.addEventListener('click', () => contactForm.reset());

                    const clearBtn = document.createElement('button');
                    clearBtn.type = 'button';
                    clearBtn.className = 'btn btn-outline btn-sm';
                    clearBtn.textContent = 'Clear';
                    clearBtn.addEventListener('click', () => {
                        contactForm.reset();
                        setFeedback(contactFeedback, '');
                        contactMailtoFallback.hidden = true;
                        contactMailtoFallback.innerHTML = '';
                    });

                    contactMailtoFallback.appendChild(gmailLink);
                    contactMailtoFallback.appendChild(link);
                    contactMailtoFallback.appendChild(clearBtn);
                    contactMailtoFallback.hidden = false;
                }
            } finally {
                if (contactSubmitBtn) {
                    contactSubmitBtn.disabled = false;
                    contactSubmitBtn.textContent = 'Send Message';
                }
            }
        });
    }
}

initLanding();
