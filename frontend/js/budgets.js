/**
 * Monthly Budget Management Module: Set monthly limits persisted in MongoDB Atlas,
 * compute actual spending from expenses, display remaining budget, progress bar, and alerts.
 */

import { apiRequest } from './apiClient.js';
import { calculateMonthlyBudgetStatus } from './finance.js';
import { formatINR, formatMonthLabel, getCurrentMonthKey, setFeedback } from './utils.js';

export function createBudgetController({ state, dom, toast, onDataChanged }) {
    function render() {
        const selectedMonth = dom.budgetMonth.value || getCurrentMonthKey();
        const status = calculateMonthlyBudgetStatus(state.expenses, state.budgets, selectedMonth);

        dom.budgetTargetDisplay.textContent =
            status.budgetAmount > 0 ? formatINR(status.budgetAmount) : 'Not set';
        dom.budgetSpentDisplay.textContent = formatINR(status.spent);

        if (status.budgetAmount > 0) {
            dom.budgetRemainingDisplay.textContent =
                status.remaining >= 0
                    ? formatINR(status.remaining)
                    : `-${formatINR(Math.abs(status.remaining))}`;
            dom.budgetRemainingDisplay.classList.toggle('is-negative', status.remaining < 0);
            dom.budgetAmount.value = status.budgetAmount;
        } else {
            dom.budgetRemainingDisplay.textContent = '—';
            dom.budgetRemainingDisplay.classList.remove('is-negative');
            dom.budgetAmount.value = '';
        }

        const roundedPct = Math.round(status.rawPercent);
        dom.budgetProgressLabel.textContent = `Budget utilization (${formatMonthLabel(selectedMonth)})`;
        dom.budgetPercentLabel.textContent = status.budgetAmount > 0 ? `${roundedPct}%` : '0%';
        dom.budgetProgressBar.style.width = `${status.clampedPercent}%`;
        dom.budgetProgressTrack.setAttribute('aria-valuenow', String(Math.min(100, roundedPct)));

        dom.budgetProgressBar.classList.remove('is-warning', 'is-exceeded', 'is-complete');
        dom.budgetAlertBanner.className = 'alert-banner';

        if (status.status === 'exceeded') {
            dom.budgetProgressBar.classList.add('is-exceeded');
            dom.budgetAlertBanner.classList.add('alert-exceeded');
            dom.budgetAlertBanner.textContent = `Alert: Budget exceeded by ${formatINR(Math.abs(status.remaining))} for ${formatMonthLabel(selectedMonth)}.`;
        } else if (status.status === 'warning') {
            dom.budgetProgressBar.classList.add('is-warning');
            dom.budgetAlertBanner.classList.add('alert-warning');
            dom.budgetAlertBanner.textContent = `Warning: ${roundedPct}% of your ${formatMonthLabel(selectedMonth)} budget is spent (${formatINR(status.remaining)} remaining).`;
        } else if (status.status === 'healthy') {
            dom.budgetAlertBanner.classList.add('alert-healthy');
            dom.budgetAlertBanner.textContent = `Healthy: ${formatINR(status.remaining)} remaining in your ${formatMonthLabel(selectedMonth)} budget.`;
        } else {
            dom.budgetAlertBanner.classList.add('alert-neutral');
            dom.budgetAlertBanner.textContent = `No budget set for ${formatMonthLabel(selectedMonth)}. Enter a limit above to activate alerts.`;
        }
    }

    function wire() {
        dom.budgetMonth.addEventListener('change', () => {
            setFeedback(dom.budgetFormFeedback, '');
            render();
        });

        dom.budgetForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            setFeedback(dom.budgetFormFeedback, '');

            const monthKey = dom.budgetMonth.value;
            const limit = Number(dom.budgetAmount.value);
            if (!/^\d{4}-\d{2}$/.test(monthKey) || !Number.isFinite(limit) || limit <= 0) {
                setFeedback(
                    dom.budgetFormFeedback,
                    'Select a valid month and enter a positive budget amount.',
                    'error'
                );
                return;
            }

            try {
                await apiRequest('/budgets', {
                    method: 'POST',
                    body: { monthKey, category: 'ALL', limitAmount: limit }
                });
                state.budgets[monthKey] = limit;
                onDataChanged();
                setFeedback(
                    dom.budgetFormFeedback,
                    `Budget saved for ${formatMonthLabel(monthKey)}.`,
                    'success'
                );
                toast.show(`Monthly budget set to ${formatINR(limit)}`, 'success');
            } catch (err) {
                setFeedback(dom.budgetFormFeedback, err.message || 'Failed to save budget.', 'error');
            }
        });
    }

    return { render, wire };
}
