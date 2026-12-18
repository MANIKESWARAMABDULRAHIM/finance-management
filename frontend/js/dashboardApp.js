/**
 * Authenticated Finance Dashboard Orchestrator (dashboard.html)
 */

import { initThemeToggle } from './theme.js';
import { requireAuthSession, verifyAuthSession, clearActiveSession } from './auth.js';
import { apiRequest, fetchAllFinanceData } from './apiClient.js';
import {
    calculateTotals,
    getRecentTransactions,
    buildFinancialCSV
} from './finance.js';
import {
    formatINR,
    formatDateDisplay,
    getCurrentMonthKey,
    getTodayISO,
    escapeHTML,
    setFeedback,
    createToastManager
} from './utils.js';
import { createIncomeController } from './income.js';
import { createExpenseController } from './expenses.js';
import { createBudgetController } from './budgets.js';
import { createGoalsController } from './goals.js';
import { createAnalyticsController } from './analytics.js';

const PROTECTED_VIEWS = ['dashboard', 'income', 'expenses', 'budgets', 'savings', 'analytics'];

// Guard against unauthenticated direct visits and browser back-forward cache after logout
const activeSession = requireAuthSession('login.html?auth=required');
window.addEventListener('pageshow', (event) => {
    const ok = requireAuthSession('login.html?auth=required');
    if (ok && event.persisted) {
        if (dom.appShell) dom.appShell.hidden = true;
        verifyAuthSession('login.html?auth=required').then((verified) => {
            if (verified && dom.appShell) dom.appShell.hidden = false;
        });
    }
});
window.addEventListener('udyvexa:unauthorized', () => {
    if (dom.appShell) dom.appShell.hidden = true;
    window.location.replace('login.html?auth=required');
});

const state = {
    session: activeSession,
    incomes: [],
    expenses: [],
    budgets: {},
    savingsGoals: [],
    activeView: 'dashboard',
    sidebarCollapsed: false,
    fxRates: null,
    fxUpdatedUtc: null
};

const toast = createToastManager(document.getElementById('toastContainer'));

let activeEditSubmitHandler = null;
let activeConfirmHandler = null;

const dom = {
    appShell: document.getElementById('appShell'),
    workspaceLayout: document.getElementById('workspaceLayout'),
    appSidebar: document.getElementById('appSidebar'),
    sidebarToggleBtn: document.getElementById('sidebarToggleBtn'),
    mobileSidebarCloseBtn: document.getElementById('mobileSidebarCloseBtn'),
    sidebarBackdrop: document.getElementById('sidebarBackdrop'),
    sidebarNav: document.getElementById('sidebarNav'),
    appBrandLink: document.getElementById('appBrandLink'),
    topNavDashboardBtn: document.getElementById('topNavDashboardBtn'),
    userAvatar: document.getElementById('userAvatar'),
    userDisplayName: document.getElementById('userDisplayName'),
    userDisplayStatus: document.getElementById('userDisplayStatus'),
    logoutBtn: document.getElementById('logoutBtn'),

    views: {
        dashboard: document.getElementById('viewDashboard'),
        income: document.getElementById('viewIncome'),
        expenses: document.getElementById('viewExpenses'),
        budgets: document.getElementById('viewBudgets'),
        savings: document.getElementById('viewSavings'),
        analytics: document.getElementById('viewAnalytics')
    },

    // Dashboard summary
    totalIncome: document.getElementById('totalIncome'),
    incomeCountMeta: document.getElementById('incomeCountMeta'),
    totalExpenses: document.getElementById('totalExpenses'),
    expenseCountMeta: document.getElementById('expenseCountMeta'),
    availableBalance: document.getElementById('availableBalance'),
    availableBalanceMeta: document.getElementById('availableBalanceMeta'),
    recentTransactions: document.getElementById('recentTransactions'),
    refreshDashboardBtn: document.getElementById('refreshDashboardBtn'),
    exportCsvBtn: document.getElementById('exportCsvBtn'),
    clearDataBtn: document.getElementById('clearDataBtn'),

    // Income
    incomeForm: document.getElementById('incomeForm'),
    incomeSource: document.getElementById('incomeSource'),
    incomeAmount: document.getElementById('incomeAmount'),
    incomeDate: document.getElementById('incomeDate'),
    incomeFormFeedback: document.getElementById('incomeFormFeedback'),
    incomeSearch: document.getElementById('incomeSearch'),
    incomeSortBy: document.getElementById('incomeSortBy'),
    incomeTotalBadge: document.getElementById('incomeTotalBadge'),
    incomeRecords: document.getElementById('incomeRecords'),
    incomePagination: document.getElementById('incomePagination'),

    // Expenses
    expenseForm: document.getElementById('expenseForm'),
    expenseCategory: document.getElementById('expenseCategory'),
    expenseAmount: document.getElementById('expenseAmount'),
    expenseDate: document.getElementById('expenseDate'),
    expenseDescription: document.getElementById('expenseDescription'),
    expenseFormFeedback: document.getElementById('expenseFormFeedback'),
    expenseTotalBadge: document.getElementById('expenseTotalBadge'),
    expenseSearch: document.getElementById('expenseSearch'),
    expenseFilterCategory: document.getElementById('expenseFilterCategory'),
    expenseFilterMonth: document.getElementById('expenseFilterMonth'),
    expenseFilterDate: document.getElementById('expenseFilterDate'),
    expenseSortBy: document.getElementById('expenseSortBy'),
    clearExpenseFilters: document.getElementById('clearExpenseFilters'),
    expenseRecords: document.getElementById('expenseRecords'),
    expensePagination: document.getElementById('expensePagination'),

    // Budgets
    budgetForm: document.getElementById('budgetForm'),
    budgetMonth: document.getElementById('budgetMonth'),
    budgetAmount: document.getElementById('budgetAmount'),
    budgetFormFeedback: document.getElementById('budgetFormFeedback'),
    budgetTargetDisplay: document.getElementById('budgetTargetDisplay'),
    budgetSpentDisplay: document.getElementById('budgetSpentDisplay'),
    budgetRemainingDisplay: document.getElementById('budgetRemainingDisplay'),
    budgetProgressLabel: document.getElementById('budgetProgressLabel'),
    budgetPercentLabel: document.getElementById('budgetPercentLabel'),
    budgetProgressTrack: document.getElementById('budgetProgressTrack'),
    budgetProgressBar: document.getElementById('budgetProgressBar'),
    budgetAlertBanner: document.getElementById('budgetAlertBanner'),

    // Savings Goals
    goalsAccountBalanceBadge: document.getElementById('goalsAccountBalanceBadge'),
    goalsTotalSavedBadge: document.getElementById('goalsTotalSavedBadge'),
    goalsAvailableBadge: document.getElementById('goalsAvailableBadge'),
    savingsGoalForm: document.getElementById('savingsGoalForm'),
    goalName: document.getElementById('goalName'),
    goalTarget: document.getElementById('goalTarget'),
    goalCurrent: document.getElementById('goalCurrent'),
    goalFormFeedback: document.getElementById('goalFormFeedback'),
    savingsGoalsList: document.getElementById('savingsGoalsList'),

    // Analytics & FX
    kpiMonthsTracked: document.getElementById('kpiMonthsTracked'),
    kpiAvgSavings: document.getElementById('kpiAvgSavings'),
    kpiSavingsRate: document.getElementById('kpiSavingsRate'),
    summaryTotalIncome: document.getElementById('summaryTotalIncome'),
    summaryTotalExpenses: document.getElementById('summaryTotalExpenses'),
    summaryTotalSavings: document.getElementById('summaryTotalSavings'),
    summaryAvailableBalance: document.getElementById('summaryAvailableBalance'),
    summaryAccountBalance: document.getElementById('summaryAccountBalance'),
    financialHealthCard: document.getElementById('financialHealthCard'),
    healthStatusImg: document.getElementById('healthStatusImg'),
    healthStatusBadge: document.getElementById('healthStatusBadge'),
    healthExpenseRatioText: document.getElementById('healthExpenseRatioText'),
    healthStatusTitle: document.getElementById('healthStatusTitle'),
    healthStatusMessage: document.getElementById('healthStatusMessage'),
    monthlyChartContainer: document.getElementById('monthlyChartContainer'),
    chartTooltip: document.getElementById('chartTooltip'),
    savingsTrendContainer: document.getElementById('savingsTrendContainer'),
    trendTooltip: document.getElementById('trendTooltip'),
    categoryDonutContainer: document.getElementById('categoryDonutContainer'),
    categoryDonutLegend: document.getElementById('categoryDonutLegend'),
    analyticsBudgetVisual: document.getElementById('analyticsBudgetVisual'),
    analyticsGoalsVisual: document.getElementById('analyticsGoalsVisual'),
    monthlySummaryTableContainer: document.getElementById('monthlySummaryTableContainer'),
    fetchRatesBtn: document.getElementById('fetchRatesBtn'),
    fxAmountInput: document.getElementById('fxAmountInput'),
    fxStatusText: document.getElementById('fxStatusText'),
    fxRatesGrid: document.getElementById('fxRatesGrid'),

    // Modals
    editModal: document.getElementById('editModal'),
    editModalTitle: document.getElementById('editModalTitle'),
    editModalForm: document.getElementById('editModalForm'),
    editModalFields: document.getElementById('editModalFields'),
    editModalFeedback: document.getElementById('editModalFeedback'),
    closeEditModalBtn: document.getElementById('closeEditModalBtn'),
    cancelEditModalBtn: document.getElementById('cancelEditModalBtn'),

    confirmModal: document.getElementById('confirmModal'),
    confirmModalTitle: document.getElementById('confirmModalTitle'),
    confirmModalMessage: document.getElementById('confirmModalMessage'),
    closeConfirmModalBtn: document.getElementById('closeConfirmModalBtn'),
    cancelConfirmBtn: document.getElementById('cancelConfirmBtn'),
    acceptConfirmBtn: document.getElementById('acceptConfirmBtn')
};

/* ==========================================================================
   Modals
   ========================================================================== */

function openEditModal({ title, fields, onSubmit }) {
    dom.editModalTitle.textContent = title;
    setFeedback(dom.editModalFeedback, '');
    dom.editModalFields.innerHTML = '';

    fields.forEach((field) => {
        const group = document.createElement('div');
        group.className = 'field-group';

        const label = document.createElement('label');
        label.setAttribute('for', `modal_${field.name}`);
        label.textContent = field.label;

        const input = document.createElement('input');
        input.id = `modal_${field.name}`;
        input.name = field.name;
        input.type = field.type || 'text';
        input.value = field.value ?? '';
        if (field.min !== undefined) input.min = String(field.min);
        if (field.step !== undefined) input.step = String(field.step);
        if (field.placeholder) input.placeholder = field.placeholder;
        if (field.required) input.required = true;

        group.appendChild(label);
        group.appendChild(input);
        dom.editModalFields.appendChild(group);
    });

    activeEditSubmitHandler = onSubmit;
    dom.editModal.hidden = false;
    const firstInput = dom.editModalFields.querySelector('input');
    if (firstInput) firstInput.focus();
}

function closeEditModal() {
    dom.editModal.hidden = true;
    activeEditSubmitHandler = null;
    dom.editModalFields.innerHTML = '';
    setFeedback(dom.editModalFeedback, '');
}

function openConfirmModal({ title, message, confirmLabel = 'Delete', onConfirm }) {
    dom.confirmModalTitle.textContent = title;
    dom.confirmModalMessage.textContent = message;
    dom.acceptConfirmBtn.textContent = confirmLabel;
    activeConfirmHandler = onConfirm;
    dom.confirmModal.hidden = false;
    dom.acceptConfirmBtn.focus();
}

function closeConfirmModal() {
    dom.confirmModal.hidden = true;
    activeConfirmHandler = null;
}

/* ==========================================================================
   Dashboard & Profile Rendering
   ========================================================================== */

function renderProfile() {
    if (!state.session) return;
    const initials = (state.session.name || state.session.email)
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((p) => p[0].toUpperCase())
        .join('');

    dom.userAvatar.textContent = initials || 'UF';
    dom.userDisplayName.textContent = state.session.name || state.session.email;
    dom.userDisplayStatus.textContent = state.session.email;
}

function renderDashboardOverview() {
    const { totalIncome, totalExpenses, totalSavings, availableBalance } = calculateTotals(
        state.incomes,
        state.expenses,
        state.savingsGoals
    );

    dom.totalIncome.textContent = formatINR(totalIncome);
    dom.incomeCountMeta.textContent =
        state.incomes.length === 0
            ? 'No income entries recorded'
            : `${state.incomes.length} income ${state.incomes.length === 1 ? 'record' : 'records'}`;

    dom.totalExpenses.textContent = formatINR(totalExpenses);
    dom.expenseCountMeta.textContent =
        state.expenses.length === 0
            ? 'No expense entries recorded'
            : `${state.expenses.length} expense ${state.expenses.length === 1 ? 'record' : 'records'}`;

    dom.availableBalance.textContent = formatINR(availableBalance);
    dom.availableBalance.classList.toggle('is-negative', availableBalance < 0);

    if (totalIncome === 0 && totalExpenses === 0 && totalSavings === 0) {
        dom.availableBalanceMeta.textContent = 'Income minus expenses & savings';
    } else if (totalSavings > 0) {
        dom.availableBalanceMeta.textContent = `After ${formatINR(totalSavings)} allocated to savings`;
    } else {
        dom.availableBalanceMeta.textContent = 'Income minus expenses & savings';
    }

    const recent = getRecentTransactions(state.incomes, state.expenses, 4);
    if (recent.length === 0) {
        dom.recentTransactions.innerHTML = `
            <div class="empty-state compact">
                <p>No transactions available yet.</p>
            </div>
        `;
        return;
    }

    dom.recentTransactions.innerHTML = recent
        .map((tx) => {
            const sign = tx.type === 'income' ? '+' : '-';
            const typeClass = tx.type === 'income' ? 'type-income' : 'type-expense';
            return `
                <div class="recent-item">
                    <div class="recent-info">
                        <span class="recent-title">${escapeHTML(tx.title)}</span>
                        <span class="recent-date">${escapeHTML(tx.subtitle)} • ${escapeHTML(formatDateDisplay(tx.date))}</span>
                    </div>
                    <span class="recent-amount ${typeClass}">${sign}${formatINR(tx.amount)}</span>
                </div>
            `;
        })
        .join('');
}

/* ==========================================================================
   Controllers & Shell Navigation
   ========================================================================== */

let incomeCtrl;
let expenseCtrl;
let budgetCtrl;
let goalsCtrl;
let analyticsCtrl;

function renderAllViews() {
    renderProfile();
    renderDashboardOverview();
    incomeCtrl.render();
    expenseCtrl.render();
    budgetCtrl.render();
    goalsCtrl.render();
    analyticsCtrl.render();
}

function closeMobileSidebar() {
    dom.appSidebar.classList.remove('is-open');
    dom.sidebarBackdrop.hidden = true;
}

function switchWorkspaceView(viewName, { updateHash = true } = {}) {
    if (!requireAuthSession('login.html?auth=required')) return;
    const target = PROTECTED_VIEWS.includes(viewName) ? viewName : 'dashboard';
    state.activeView = target;

    Object.entries(dom.views).forEach(([key, sectionEl]) => {
        if (sectionEl) sectionEl.hidden = key !== target;
    });

    dom.sidebarNav.querySelectorAll('.sidebar-item').forEach((btn) => {
        btn.classList.toggle('active', btn.dataset.view === target);
    });

    dom.topNavDashboardBtn.classList.toggle('active', target === 'dashboard');
    closeMobileSidebar();

    if (updateHash && window.location.hash !== `#${target}`) {
        history.replaceState(null, '', `#${target}`);
    }

    if (target === 'analytics') {
        analyticsCtrl.render();
    }
}

function wireShellEvents() {
    dom.sidebarToggleBtn.addEventListener('click', () => {
        if (window.innerWidth <= 860) {
            const isOpen = dom.appSidebar.classList.toggle('is-open');
            dom.sidebarBackdrop.hidden = !isOpen;
            dom.sidebarToggleBtn.setAttribute('aria-expanded', String(isOpen));
        } else {
            state.sidebarCollapsed = !state.sidebarCollapsed;
            dom.workspaceLayout.classList.toggle('sidebar-collapsed', state.sidebarCollapsed);
            dom.sidebarToggleBtn.setAttribute('aria-expanded', String(!state.sidebarCollapsed));
        }
    });

    dom.mobileSidebarCloseBtn.addEventListener('click', closeMobileSidebar);
    dom.sidebarBackdrop.addEventListener('click', closeMobileSidebar);

    dom.sidebarNav.addEventListener('click', (event) => {
        const btn = event.target.closest('.sidebar-item[data-view]');
        if (btn) switchWorkspaceView(btn.dataset.view);
    });

    dom.topNavDashboardBtn.addEventListener('click', () => switchWorkspaceView('dashboard'));
    dom.appBrandLink.addEventListener('click', (event) => {
        event.preventDefault();
        switchWorkspaceView('dashboard');
    });

    document.querySelectorAll('[data-switch-view]').forEach((btn) => {
        btn.addEventListener('click', () => switchWorkspaceView(btn.dataset.switchView));
    });

    // Logout clears SessionStorage + JWT cookie & redirects to Login
    dom.logoutBtn.addEventListener('click', async () => {
        await clearActiveSession();
        window.location.replace('login.html');
    });

    // Dashboard Refresh: re-reads stored user records from MongoDB Atlas and refreshes all metrics/charts
    dom.refreshDashboardBtn.addEventListener('click', async () => {
        dom.refreshDashboardBtn.disabled = true;
        try {
            const loaded = await fetchAllFinanceData();
            state.incomes = loaded.incomes;
            state.expenses = loaded.expenses;
            state.budgets = loaded.budgets;
            state.savingsGoals = loaded.savingsGoals;
            renderAllViews();
            toast.show('Dashboard refreshed from MongoDB Atlas.', 'success');
        } catch (err) {
            toast.show(err.message || 'Unable to refresh dashboard.', 'error');
        } finally {
            dom.refreshDashboardBtn.disabled = false;
        }
    });

    // CSV Export + Clear Data
    dom.exportCsvBtn.addEventListener('click', () => {
        if (state.incomes.length === 0 && state.expenses.length === 0) {
            toast.show('Add at least one income or expense record before exporting CSV.', 'warning');
            return;
        }
        const csvContent = buildFinancialCSV(state.incomes, state.expenses);
        const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `udyvexa-smartfinance-${getTodayISO()}.csv`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        toast.show('CSV report exported.', 'success');
    });

    dom.clearDataBtn.addEventListener('click', () => {
        openConfirmModal({
            title: 'Clear Your Financial Data',
            message: 'Remove all saved income, expenses, budgets, and savings goals for this account? You will start fresh at ₹0.',
            confirmLabel: 'Clear All',
            onConfirm: async () => {
                try {
                    await apiRequest('/dashboard/clear-all', { method: 'DELETE' });
                    state.incomes = [];
                    state.expenses = [];
                    state.budgets = {};
                    state.savingsGoals = [];
                    incomeCtrl.resetPagination();
                    expenseCtrl.resetPagination();
                    renderAllViews();
                    toast.show('Your financial data has been cleared.', 'info');
                } catch (err) {
                    toast.show(err.message || 'Failed to clear account data.', 'error');
                }
            }
        });
    });

    // Modals
    dom.editModalForm.addEventListener('submit', async (event) => {
        event.preventDefault();
        if (!activeEditSubmitHandler) return;
        const submitBtn = dom.editModalForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.disabled = true;
        try {
            const formData = new FormData(dom.editModalForm);
            const values = Object.fromEntries(formData.entries());
            const validationError = await activeEditSubmitHandler(values);
            if (validationError) {
                setFeedback(dom.editModalFeedback, validationError, 'error');
                return;
            }
            closeEditModal();
        } finally {
            if (submitBtn) submitBtn.disabled = false;
        }
    });

    dom.closeEditModalBtn.addEventListener('click', closeEditModal);
    dom.cancelEditModalBtn.addEventListener('click', closeEditModal);
    dom.editModal.addEventListener('click', (event) => {
        if (event.target === dom.editModal) closeEditModal();
    });

    dom.acceptConfirmBtn.addEventListener('click', async () => {
        const handler = activeConfirmHandler;
        closeConfirmModal();
        if (typeof handler === 'function') await handler();
    });
    dom.closeConfirmModalBtn.addEventListener('click', closeConfirmModal);
    dom.cancelConfirmBtn.addEventListener('click', closeConfirmModal);
    dom.confirmModal.addEventListener('click', (event) => {
        if (event.target === dom.confirmModal) closeConfirmModal();
    });

    document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape') {
            if (!dom.editModal.hidden) closeEditModal();
            if (!dom.confirmModal.hidden) closeConfirmModal();
            closeMobileSidebar();
        }
    });
    window.addEventListener('hashchange', () => {
        if (!requireAuthSession('login.html?auth=required')) return;
        const hashView = window.location.hash.replace('#', '');
        if (PROTECTED_VIEWS.includes(hashView)) {
            switchWorkspaceView(hashView, { updateHash: false });
        }
    });
}

async function initDashboard() {
    if (!state.session) return;

    try {
        const verified = await verifyAuthSession('login.html?auth=required');
        if (!verified) return;
        state.session = verified;

        const loaded = await fetchAllFinanceData();
        state.incomes = loaded.incomes;
        state.expenses = loaded.expenses;
        state.budgets = loaded.budgets;
        state.savingsGoals = loaded.savingsGoals;
    } catch (err) {
        toast.show(err.message || 'Unable to connect to UDYVEXA backend.', 'error');
    }

    if (dom.appShell) {
        dom.appShell.hidden = false;
    }
    initThemeToggle();

    const today = getTodayISO();
    dom.incomeDate.value = today;
    dom.expenseDate.value = today;
    dom.budgetMonth.value = getCurrentMonthKey();

    incomeCtrl = createIncomeController({
        state,
        dom,
        toast,
        openEditModal,
        openConfirmModal,
        onDataChanged: renderAllViews
    });

    expenseCtrl = createExpenseController({
        state,
        dom,
        toast,
        openEditModal,
        openConfirmModal,
        onDataChanged: renderAllViews
    });

    budgetCtrl = createBudgetController({
        state,
        dom,
        toast,
        onDataChanged: renderAllViews
    });

    goalsCtrl = createGoalsController({
        state,
        dom,
        toast,
        openEditModal,
        openConfirmModal,
        onDataChanged: renderAllViews
    });

    analyticsCtrl = createAnalyticsController({
        state,
        dom,
        toast
    });

    incomeCtrl.wire();
    expenseCtrl.wire();
    budgetCtrl.wire();
    goalsCtrl.wire();
    analyticsCtrl.wire();
    wireShellEvents();

    renderAllViews();
    const initialHash = window.location.hash.replace('#', '');
    switchWorkspaceView(PROTECTED_VIEWS.includes(initialHash) ? initialHash : 'dashboard');
}

initDashboard();
