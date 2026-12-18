/**
 * Core personal finance calculations, filtering, sorting, analytics,
 * CSV generation, and JSON import validation.
 */

import { escapeCSV, isValidISODate, formatMonthLabel, generateId } from './utils.js';

const HEALTH_IMAGES = {
    neutral: new URL('../assets/health-neutral.svg', import.meta.url).href,
    danger: new URL('../assets/health-danger.svg', import.meta.url).href,
    warning: new URL('../assets/health-warning.svg', import.meta.url).href,
    healthy: new URL('../assets/health-healthy.svg', import.meta.url).href
};

export function calculateTotals(incomes, expenses, savingsGoals = []) {
    let totalIncome = 0;
    for (let i = 0; i < incomes.length; i += 1) {
        totalIncome += Number(incomes[i].amount) || 0;
    }

    let totalExpenses = 0;
    for (let i = 0; i < expenses.length; i += 1) {
        totalExpenses += Number(expenses[i].amount) || 0;
    }

    let totalSavings = 0;
    for (let i = 0; i < savingsGoals.length; i += 1) {
        totalSavings += Math.max(0, Number(savingsGoals[i].currentAmount) || 0);
    }

    const totalAccountBalance = totalIncome - totalExpenses;
    const availableBalance = totalAccountBalance - totalSavings;
    const savingsRate = totalIncome > 0 ? (totalAccountBalance / totalIncome) * 100 : 0;

    return {
        totalIncome,
        totalExpenses,
        totalSavings,
        totalAccountBalance,
        availableBalance,
        savingsRate
    };
}

export function evaluateFinancialHealth({
    totalIncome,
    totalExpenses,
    totalAccountBalance,
    availableBalance,
    savingsRate
}) {
    const expenseRatio = totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : totalExpenses > 0 ? 100 : 0;

    if (totalIncome === 0 && totalExpenses === 0) {
        return {
            tier: 'neutral',
            badge: 'No Data',
            title: 'Awaiting Financial Records',
            message: 'Add income and expense records to detect your financial health status.',
            imageSrc: HEALTH_IMAGES.neutral,
            expenseRatio: 0
        };
    }

    if (totalAccountBalance < 0 || availableBalance < 0 || (totalIncome === 0 && totalExpenses > 0)) {
        return {
            tier: 'danger',
            badge: 'Critical / Poor',
            title: 'Need to Reduce Expenses Urgently',
            message: 'Expenses or savings allocations exceed your income. Cut discretionary spending immediately.',
            imageSrc: HEALTH_IMAGES.danger,
            expenseRatio
        };
    }

    if (savingsRate < 20) {
        return {
            tier: 'warning',
            badge: 'Bad / Caution',
            title: 'Need to Reduce Expenses',
            message: 'More than 80% of your income is being spent. Lowering monthly costs will protect your balance.',
            imageSrc: HEALTH_IMAGES.warning,
            expenseRatio
        };
    }

    if (savingsRate < 40) {
        return {
            tier: 'good',
            badge: 'Good',
            title: 'Good Financial Balance',
            message: 'Expenses are under control with steady room to grow your savings goals.',
            imageSrc: HEALTH_IMAGES.healthy,
            expenseRatio
        };
    }

    return {
        tier: 'healthy',
        badge: 'Healthy',
        title: 'Healthy Financial Status',
        message: 'Strong surplus! Expenses are minimal compared to income, keeping your finances secure.',
        imageSrc: 'assets/health-healthy.svg',
        expenseRatio
    };
}

export function getRecentTransactions(incomes, expenses, limit = 5) {
    const combined = [
        ...incomes.map((item) => ({
            id: item.id,
            type: 'income',
            title: item.source,
            subtitle: 'Income',
            amount: Number(item.amount) || 0,
            date: item.date
        })),
        ...expenses.map((item) => ({
            id: item.id,
            type: 'expense',
            title: item.description || item.category,
            subtitle: item.category,
            amount: Number(item.amount) || 0,
            date: item.date
        }))
    ];

    combined.sort((a, b) => {
        const dateDiff = String(b.date).localeCompare(String(a.date));
        if (dateDiff !== 0) return dateDiff;
        return Number(b.id) - Number(a.id);
    });

    return combined.slice(0, limit);
}

export function getUniqueCategories(expenses) {
    const categorySet = new Set();
    expenses.forEach((expense) => {
        if (expense.category && String(expense.category).trim()) {
            categorySet.add(String(expense.category).trim());
        }
    });
    return Array.from(categorySet).sort((a, b) => a.localeCompare(b));
}

export function filterAndSortIncomes(incomes, { search = '', sortBy = 'date-desc' } = {}) {
    const query = String(search || '').trim().toLowerCase();

    const filtered = incomes.filter((income) => {
        if (!query) return true;
        const sourceMatch = String(income.source || '').toLowerCase().includes(query);
        const amountMatch = String(income.amount || '').includes(query);
        const dateMatch = String(income.date || '').includes(query);
        return sourceMatch || amountMatch || dateMatch;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
        switch (sortBy) {
            case 'date-asc':
                return String(a.date).localeCompare(String(b.date)) || Number(a.id) - Number(b.id);
            case 'amount-desc':
                return (Number(b.amount) || 0) - (Number(a.amount) || 0);
            case 'amount-asc':
                return (Number(a.amount) || 0) - (Number(b.amount) || 0);
            case 'date-desc':
            default:
                return String(b.date).localeCompare(String(a.date)) || Number(b.id) - Number(a.id);
        }
    });

    return sorted;
}

export function filterAndSortExpenses(
    expenses,
    { search = '', category = 'all', month = 'all', exactDate = '', sortBy = 'date-desc' } = {}
) {
    const query = String(search || '').trim().toLowerCase();

    const filtered = expenses.filter((expense) => {
        if (category !== 'all' && String(expense.category).toLowerCase() !== String(category).toLowerCase()) {
            return false;
        }
        if (month !== 'all' && !String(expense.date || '').startsWith(month)) {
            return false;
        }
        if (exactDate && String(expense.date || '') !== exactDate) {
            return false;
        }
        if (query) {
            const catMatch = String(expense.category || '').toLowerCase().includes(query);
            const descMatch = String(expense.description || '').toLowerCase().includes(query);
            const amtMatch = String(expense.amount || '').includes(query);
            return catMatch || descMatch || amtMatch;
        }
        return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
        switch (sortBy) {
            case 'date-asc':
                return String(a.date).localeCompare(String(b.date)) || Number(a.id) - Number(b.id);
            case 'amount-desc':
                return (Number(b.amount) || 0) - (Number(a.amount) || 0);
            case 'amount-asc':
                return (Number(a.amount) || 0) - (Number(b.amount) || 0);
            case 'category-asc':
                return String(a.category || '').localeCompare(String(b.category || ''));
            case 'date-desc':
            default:
                return String(b.date).localeCompare(String(a.date)) || Number(b.id) - Number(a.id);
        }
    });

    return sorted;
}

export function calculateMonthlyBudgetStatus(expenses, budgets, monthKey) {
    const budgetAmount = Number(budgets[monthKey]) || 0;
    let spent = 0;

    for (let i = 0; i < expenses.length; i += 1) {
        const exp = expenses[i];
        if (String(exp.date || '').startsWith(monthKey)) {
            spent += Number(exp.amount) || 0;
        }
    }

    const remaining = budgetAmount - spent;
    const rawPercent = budgetAmount > 0 ? (spent / budgetAmount) * 100 : 0;
    const clampedPercent = Math.min(100, Math.max(0, rawPercent));

    let status = 'unset';
    if (budgetAmount > 0) {
        if (rawPercent > 100) {
            status = 'exceeded';
        } else if (rawPercent >= 80) {
            status = 'warning';
        } else {
            status = 'healthy';
        }
    }

    return {
        monthKey,
        budgetAmount,
        spent,
        remaining,
        rawPercent,
        clampedPercent,
        status
    };
}

export function calculateSavingsGoalProgress(goal) {
    const target = Math.max(0, Number(goal.targetAmount) || 0);
    const current = Math.max(0, Number(goal.currentAmount) || 0);
    const remaining = Math.max(0, target - current);
    const rawPercent = target > 0 ? (current / target) * 100 : 0;
    const clampedPercent = Math.min(100, Math.max(0, rawPercent));
    const completed = target > 0 && current >= target;

    return {
        target,
        current,
        remaining,
        rawPercent,
        clampedPercent,
        completed
    };
}

export function computeMonthlyAnalytics(incomes, expenses) {
    const monthMap = new Map();

    const ensureMonth = (monthKey) => {
        if (!monthMap.has(monthKey)) {
            monthMap.set(monthKey, {
                monthKey,
                label: formatMonthLabel(monthKey),
                income: 0,
                expenses: 0,
                savings: 0
            });
        }
        return monthMap.get(monthKey);
    };

    incomes.forEach((item) => {
        if (typeof item.date === 'string' && /^\d{4}-\d{2}/.test(item.date)) {
            ensureMonth(item.date.slice(0, 7)).income += Number(item.amount) || 0;
        }
    });

    expenses.forEach((item) => {
        if (typeof item.date === 'string' && /^\d{4}-\d{2}/.test(item.date)) {
            ensureMonth(item.date.slice(0, 7)).expenses += Number(item.amount) || 0;
        }
    });

    const sortedMonths = Array.from(monthMap.values()).sort((a, b) =>
        a.monthKey.localeCompare(b.monthKey)
    );

    sortedMonths.forEach((entry) => {
        entry.savings = entry.income - entry.expenses;
    });

    return sortedMonths;
}

export function computeExpenseCategoryBreakdown(expenses) {
    const totalsByCategory = new Map();
    let grandTotal = 0;

    expenses.forEach((item) => {
        const category = String(item.category || 'Uncategorized').trim() || 'Uncategorized';
        const amount = Number(item.amount) || 0;
        if (amount <= 0) return;
        grandTotal += amount;
        totalsByCategory.set(category, (totalsByCategory.get(category) || 0) + amount);
    });

    const palette = [
        '#2563eb',
        '#6366f1',
        '#0ea5e9',
        '#10b981',
        '#f59e0b',
        '#ec4899',
        '#8b5cf6',
        '#14b8a6'
    ];

    return Array.from(totalsByCategory.entries())
        .sort((a, b) => b[1] - a[1])
        .map(([category, amount], index) => ({
            category,
            amount,
            percentage: grandTotal > 0 ? (amount / grandTotal) * 100 : 0,
            color: palette[index % palette.length]
        }));
}

export function buildFinancialCSV(incomes, expenses) {
    const header = ['Type', 'Source / Category', 'Description', 'Amount (INR)', 'Date'];
    const rows = [header.map(escapeCSV).join(',')];

    const combined = [
        ...incomes.map((inc) => ({
            type: 'Income',
            primary: inc.source,
            description: 'Income Record',
            amount: Number(inc.amount) || 0,
            date: inc.date
        })),
        ...expenses.map((exp) => ({
            type: 'Expense',
            primary: exp.category,
            description: exp.description || '',
            amount: Number(exp.amount) || 0,
            date: exp.date
        }))
    ].sort((a, b) => String(b.date).localeCompare(String(a.date)));

    combined.forEach((row) => {
        rows.push(
            [row.type, row.primary, row.description, row.amount.toFixed(2), row.date]
                .map(escapeCSV)
                .join(',')
        );
    });

    return rows.join('\r\n');
}

export function validateImportedFinancialJSON(parsed) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        throw new Error('Invalid JSON structure: expected an object with "incomes" and/or "expenses" arrays.');
    }

    const hasRecognizedKey =
        Object.prototype.hasOwnProperty.call(parsed, 'incomes') ||
        Object.prototype.hasOwnProperty.call(parsed, 'expenses') ||
        Object.prototype.hasOwnProperty.call(parsed, 'budgets') ||
        Object.prototype.hasOwnProperty.call(parsed, 'savingsGoals');

    if (!hasRecognizedKey) {
        throw new Error(
            'JSON must include at least one of: "incomes", "expenses", "budgets", or "savingsGoals".'
        );
    }

    const sanitizedIncomes = [];
    if (parsed.incomes !== undefined) {
        if (!Array.isArray(parsed.incomes)) {
            throw new Error('"incomes" must be an array.');
        }
        parsed.incomes.forEach((item, idx) => {
            if (!item || typeof item !== 'object') {
                throw new Error(`Income item at index ${idx} is not a valid object.`);
            }
            const source = String(item.source || '').trim();
            const amount = Number(item.amount);
            const date = String(item.date || '').trim();
            if (!source || !Number.isFinite(amount) || amount <= 0 || !isValidISODate(date)) {
                throw new Error(
                    `Income item at index ${idx} must have valid source, positive amount, and YYYY-MM-DD date.`
                );
            }
            sanitizedIncomes.push({
                id: Number.isFinite(Number(item.id)) ? Number(item.id) : generateId(),
                source,
                amount,
                date
            });
        });
    }

    const sanitizedExpenses = [];
    if (parsed.expenses !== undefined) {
        if (!Array.isArray(parsed.expenses)) {
            throw new Error('"expenses" must be an array.');
        }
        parsed.expenses.forEach((item, idx) => {
            if (!item || typeof item !== 'object') {
                throw new Error(`Expense item at index ${idx} is not a valid object.`);
            }
            const category = String(item.category || '').trim();
            const description = String(item.description || '').trim();
            const amount = Number(item.amount);
            const date = String(item.date || '').trim();
            if (!category || !description || !Number.isFinite(amount) || amount <= 0 || !isValidISODate(date)) {
                throw new Error(
                    `Expense item at index ${idx} must have category, description, positive amount, and YYYY-MM-DD date.`
                );
            }
            sanitizedExpenses.push({
                id: Number.isFinite(Number(item.id)) ? Number(item.id) : generateId(),
                category,
                description,
                amount,
                date
            });
        });
    }

    const sanitizedBudgets = {};
    if (parsed.budgets !== undefined) {
        if (!parsed.budgets || typeof parsed.budgets !== 'object' || Array.isArray(parsed.budgets)) {
            throw new Error('"budgets" must be an object keyed by YYYY-MM.');
        }
        Object.entries(parsed.budgets).forEach(([monthKey, val]) => {
            const amount = Number(val);
            if (!/^\d{4}-\d{2}$/.test(monthKey) || !Number.isFinite(amount) || amount < 0) {
                throw new Error(`Invalid budget entry for "${monthKey}".`);
            }
            sanitizedBudgets[monthKey] = amount;
        });
    }

    const sanitizedGoals = [];
    if (parsed.savingsGoals !== undefined) {
        if (!Array.isArray(parsed.savingsGoals)) {
            throw new Error('"savingsGoals" must be an array.');
        }
        parsed.savingsGoals.forEach((goal, idx) => {
            if (!goal || typeof goal !== 'object') {
                throw new Error(`Savings goal at index ${idx} is invalid.`);
            }
            const name = String(goal.name || '').trim();
            const targetAmount = Number(goal.targetAmount);
            const currentAmount = Number(goal.currentAmount || 0);
            if (
                !name ||
                !Number.isFinite(targetAmount) ||
                targetAmount <= 0 ||
                !Number.isFinite(currentAmount) ||
                currentAmount < 0
            ) {
                throw new Error(
                    `Savings goal at index ${idx} requires a name, positive targetAmount, and non-negative currentAmount.`
                );
            }
            sanitizedGoals.push({
                id: Number.isFinite(Number(goal.id)) ? Number(goal.id) : generateId(),
                name,
                targetAmount,
                currentAmount
            });
        });
    }

    return {
        incomes: sanitizedIncomes,
        expenses: sanitizedExpenses,
        budgets: sanitizedBudgets,
        savingsGoals: sanitizedGoals,
        hasIncomes: parsed.incomes !== undefined,
        hasExpenses: parsed.expenses !== undefined,
        hasBudgets: parsed.budgets !== undefined,
        hasGoals: parsed.savingsGoals !== undefined
    };
}
