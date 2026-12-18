/**
 * Centralized Fetch API client connecting the preserved UDYVEXA SmartFinance
 * frontend to the NestJS + MongoDB Atlas backend (/api).
 */

const API_BASE_URL =
    (typeof import.meta !== 'undefined' && import.meta.env && import.meta.env.VITE_API_BASE_URL) ||
    'http://localhost:5000/api';

const TOKEN_KEY = 'udyvexa_jwt_token';

export function getAuthToken() {
    try {
        return sessionStorage.getItem(TOKEN_KEY) || '';
    } catch {
        return '';
    }
}

export function setAuthToken(token) {
    try {
        if (token) {
            sessionStorage.setItem(TOKEN_KEY, token);
        } else {
            sessionStorage.removeItem(TOKEN_KEY);
        }
    } catch {
        // ignore storage restrictions
    }
}

export async function apiRequest(path, { method = 'GET', body } = {}) {
    const token = getAuthToken();
    const headers = {};

    if (body !== undefined) {
        headers['Content-Type'] = 'application/json';
    }
    if (token) {
        headers.Authorization = `Bearer ${token}`;
    }

    let response;
    try {
        response = await fetch(`${API_BASE_URL}${path}`, {
            method,
            headers,
            credentials: 'include',
            body: body !== undefined ? JSON.stringify(body) : undefined
        });
    } catch {
        throw new Error(
            'Cannot connect to the UDYVEXA backend API (port 5000). Ensure the backend server is running and connected to MongoDB Atlas.'
        );
    }

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        if (response.status === 401) {
            setAuthToken('');
            try {
                sessionStorage.removeItem('loggedInUser');
                sessionStorage.removeItem('smartfinance_session_profile');
            } catch {
                // ignore storage errors
            }
            if (typeof window !== 'undefined') {
                window.dispatchEvent(new Event('udyvexa:unauthorized'));
            }
        }
        const msg = data && data.message;
        const text = Array.isArray(msg)
            ? msg.join(' ')
            : msg || `Request failed with HTTP ${response.status}.`;
        const err = new Error(text);
        err.status = response.status;
        throw err;
    }

    return data;
}

export async function fetchAllFinanceData() {
    const firstPage = await apiRequest('/transactions?page=1&limit=100&sortBy=date-desc');
    let allTx = Array.isArray(firstPage?.items) ? [...firstPage.items] : [];
    const totalPages = Number(firstPage?.pagination?.totalPages || 1);

    if (totalPages > 1) {
        const extraPromises = [];
        for (let p = 2; p <= totalPages; p += 1) {
            extraPromises.push(apiRequest(`/transactions?page=${p}&limit=100&sortBy=date-desc`));
        }
        const extraPages = await Promise.all(extraPromises);
        extraPages.forEach((res) => {
            if (Array.isArray(res?.items)) {
                allTx = allTx.concat(res.items);
            }
        });
    }

    const incomes = [];
    const expenses = [];

    allTx.forEach((tx) => {
        if (tx.type === 'income') {
            incomes.push({
                id: String(tx._id),
                source: tx.source || tx.category || 'Income',
                amount: Number(tx.amount) || 0,
                date: tx.date
            });
        } else if (tx.type === 'expense') {
            expenses.push({
                id: String(tx._id),
                category: tx.category || 'Miscellaneous',
                description: tx.description || tx.category || '',
                amount: Number(tx.amount) || 0,
                date: tx.date
            });
        }
    });

    const [budgetList, goalList] = await Promise.all([
        apiRequest('/budgets'),
        apiRequest('/goals')
    ]);

    const budgets = {};
    if (Array.isArray(budgetList)) {
        budgetList.forEach((b) => {
            if (b.monthKey && (b.category === 'ALL' || !b.category)) {
                budgets[b.monthKey] = Number(b.limitAmount) || 0;
            }
        });
    }

    const savingsGoals = Array.isArray(goalList)
        ? goalList.map((g) => ({
              id: String(g._id),
              name: g.name,
              targetAmount: Number(g.targetAmount) || 0,
              currentAmount: Number(g.currentAmount) || 0
          }))
        : [];

    return { incomes, expenses, budgets, savingsGoals };
}
