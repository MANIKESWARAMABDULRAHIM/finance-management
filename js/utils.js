/**
 * Shared utility helpers: currency/date formatting, HTML escaping, closures
 * (paginator, toast manager), Promise-based FileReader, CSV escaping, and hashing.
 */

const inrFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
});

const compactInrFormatter = new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    notation: 'compact',
    maximumFractionDigits: 1
});

export function formatINR(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '₹0';
    return inrFormatter.format(num);
}

export function formatCompactINR(value) {
    const num = Number(value);
    if (!Number.isFinite(num)) return '₹0';
    return compactInrFormatter.format(num);
}

export function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

export function setFeedback(el, message, type = '') {
    if (!el) return;
    el.textContent = message;
    el.className = 'form-feedback';
    if (type === 'error') el.classList.add('is-error');
    if (type === 'success') el.classList.add('is-success');
}

export function formatDateDisplay(isoDate) {
    if (!isoDate || typeof isoDate !== 'string') return '';
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    if (Number.isNaN(dateObj.getTime())) return isoDate;
    return dateObj.toLocaleDateString('en-IN', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
    });
}

export function formatMonthLabel(monthKey) {
    if (!monthKey || !/^\d{4}-\d{2}$/.test(monthKey)) return monthKey;
    const [year, month] = monthKey.split('-').map(Number);
    const dateObj = new Date(year, month - 1, 1);
    return dateObj.toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

export function getCurrentMonthKey() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
}

export function getTodayISO() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
}

export function isValidISODate(dateStr) {
    if (typeof dateStr !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return false;
    }
    const [y, m, d] = dateStr.split('-').map(Number);
    const parsed = new Date(y, m - 1, d);
    return parsed.getFullYear() === y && parsed.getMonth() === m - 1 && parsed.getDate() === d;
}

export function isValidEmail(email) {
    return typeof email === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

/**
 * Closure-based unique ID generator.
 */
export const generateId = (() => {
    let counter = 0;
    return () => {
        counter = (counter + 1) % 1000;
        return Date.now() * 1000 + counter;
    };
})();

/**
 * Closure-based paginator factory.
 */
export function createPaginator(defaultPageSize = 5) {
    let currentPage = 1;
    const pageSize = Math.max(1, defaultPageSize);

    return {
        getPage() {
            return currentPage;
        },
        setPage(page) {
            const parsed = Number(page);
            if (Number.isInteger(parsed) && parsed >= 1) {
                currentPage = parsed;
            }
        },
        reset() {
            currentPage = 1;
        },
        paginate(items) {
            const totalItems = Array.isArray(items) ? items.length : 0;
            const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
            if (currentPage > totalPages) {
                currentPage = totalPages;
            }
            const startIndex = (currentPage - 1) * pageSize;
            const endIndex = Math.min(startIndex + pageSize, totalItems);
            return {
                items: totalItems > 0 ? items.slice(startIndex, endIndex) : [],
                currentPage,
                totalPages,
                totalItems,
                startItem: totalItems === 0 ? 0 : startIndex + 1,
                endItem: endIndex,
                pageSize
            };
        }
    };
}

/**
 * Shared pagination UI renderer.
 */
export function renderPaginationBar(container, pageMeta, onPageSelect) {
    if (!container) return;
    container.innerHTML = '';
    if (pageMeta.totalItems <= pageMeta.pageSize) return;

    const info = document.createElement('span');
    info.className = 'pagination-info';
    info.textContent = `Showing ${pageMeta.startItem}–${pageMeta.endItem} of ${pageMeta.totalItems}`;

    const controls = document.createElement('div');
    controls.className = 'pagination-controls';

    const makeBtn = (label, targetPage, disabled, isActive = false) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `page-btn${isActive ? ' active' : ''}`;
        btn.textContent = label;
        btn.disabled = disabled;
        if (!disabled && !isActive) {
            btn.addEventListener('click', () => onPageSelect(targetPage));
        }
        return btn;
    };

    controls.appendChild(makeBtn('Prev', pageMeta.currentPage - 1, pageMeta.currentPage <= 1));
    for (let p = 1; p <= pageMeta.totalPages; p += 1) {
        controls.appendChild(makeBtn(String(p), p, false, p === pageMeta.currentPage));
    }
    controls.appendChild(
        makeBtn('Next', pageMeta.currentPage + 1, pageMeta.currentPage >= pageMeta.totalPages)
    );

    container.appendChild(info);
    container.appendChild(controls);
}

/**
 * Closure-based toast notification manager.
 */
export function createToastManager(containerElement) {
    const activeTimers = new Set();

    function removeToast(toastEl) {
        if (!toastEl || !toastEl.parentNode) return;
        toastEl.classList.add('toast-leaving');
        setTimeout(() => {
            if (toastEl.parentNode) {
                toastEl.parentNode.removeChild(toastEl);
            }
        }, 220);
    }

    return {
        show(message, type = 'info', duration = 3600) {
            if (!containerElement) return;
            const toast = document.createElement('div');
            toast.className = `toast toast-${type}`;
            toast.setAttribute('role', 'status');

            const textSpan = document.createElement('span');
            textSpan.className = 'toast-message';
            textSpan.textContent = message;

            const closeBtn = document.createElement('button');
            closeBtn.type = 'button';
            closeBtn.className = 'toast-close';
            closeBtn.setAttribute('aria-label', 'Dismiss notification');
            closeBtn.textContent = '×';

            toast.appendChild(textSpan);
            toast.appendChild(closeBtn);
            containerElement.appendChild(toast);

            const timer = setTimeout(() => {
                activeTimers.delete(timer);
                removeToast(toast);
            }, duration);
            activeTimers.add(timer);

            closeBtn.addEventListener('click', () => {
                clearTimeout(timer);
                activeTimers.delete(timer);
                removeToast(toast);
            });
        }
    };
}

/**
 * Promise wrapper around FileReader.
 */
export function readFileAsText(file) {
    return new Promise((resolve, reject) => {
        if (!file) {
            reject(new Error('No file selected.'));
            return;
        }
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result || ''));
        reader.onerror = () => reject(new Error('Failed to read the selected file.'));
        reader.readAsText(file);
    });
}

export function escapeCSV(value) {
    const str = String(value ?? '');
    if (/[",\n\r]/.test(str)) {
        return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
}

export function generateSalt(length = 16) {
    if (window.crypto && window.crypto.getRandomValues) {
        const bytes = new Uint8Array(length);
        window.crypto.getRandomValues(bytes);
        return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    }
    return `${Date.now().toString(16)}${Math.random().toString(16).slice(2)}`;
}

export async function hashPassword(password, salt) {
    const input = `${salt}:${password}`;
    if (window.crypto && window.crypto.subtle && window.TextEncoder) {
        const encoded = new TextEncoder().encode(input);
        const hashBuffer = await window.crypto.subtle.digest('SHA-256', encoded);
        const hashArray = Array.from(new Uint8Array(hashBuffer));
        return hashArray.map((b) => b.toString(16).padStart(2, '0')).join('');
    }
    let hash = 2166136261;
    for (let i = 0; i < input.length; i += 1) {
        hash ^= input.charCodeAt(i);
        hash = Math.imul(hash, 16777619);
    }
    return `fnv_${(hash >>> 0).toString(16)}`;
}
