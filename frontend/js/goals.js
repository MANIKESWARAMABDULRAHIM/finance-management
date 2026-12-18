/**
 * Savings Goals Module: Create, update, add funds, delete, and visualize goal progress
 * persisted in MongoDB Atlas via /api/goals.
 */

import { apiRequest } from './apiClient.js';
import { calculateTotals, calculateSavingsGoalProgress } from './finance.js';
import { formatINR, escapeHTML, setFeedback } from './utils.js';

export function createGoalsController({ state, dom, toast, openEditModal, openConfirmModal, onDataChanged }) {
    function renderBalanceSummary() {
        const { totalSavings, totalAccountBalance, availableBalance } = calculateTotals(
            state.incomes,
            state.expenses,
            state.savingsGoals
        );

        if (dom.goalsAccountBalanceBadge) {
            dom.goalsAccountBalanceBadge.textContent = formatINR(totalAccountBalance);
            dom.goalsAccountBalanceBadge.classList.toggle('is-negative', totalAccountBalance < 0);
        }
        if (dom.goalsTotalSavedBadge) {
            dom.goalsTotalSavedBadge.textContent = formatINR(totalSavings);
        }
        if (dom.goalsAvailableBadge) {
            dom.goalsAvailableBadge.textContent = formatINR(availableBalance);
            dom.goalsAvailableBadge.classList.toggle('is-negative', availableBalance < 0);
        }
    }

    function render() {
        renderBalanceSummary();

        if (state.savingsGoals.length === 0) {
            dom.savingsGoalsList.innerHTML = `
                <div class="empty-state" style="grid-column: 1 / -1;">
                    <strong>No savings goals created yet</strong>
                    <p>Define a target above to monitor your progress visually.</p>
                </div>
            `;
            return;
        }

        dom.savingsGoalsList.innerHTML = state.savingsGoals
            .map((goal) => {
                const progress = calculateSavingsGoalProgress(goal);
                const pctText = `${progress.rawPercent.toFixed(1)}%`;
                const badgeText = progress.completed
                    ? 'Goal Reached'
                    : `${Math.round(progress.rawPercent)}% funded`;

                return `
                    <div class="goal-card">
                        <div class="goal-card-header">
                            <h4>${escapeHTML(goal.name)}</h4>
                            <span class="goal-status-badge${progress.completed ? ' is-done' : ''}">${badgeText}</span>
                        </div>

                        <div class="goal-stats">
                            <div class="goal-stat">
                                <span>Target</span>
                                <strong>${formatINR(progress.target)}</strong>
                            </div>
                            <div class="goal-stat">
                                <span>Saved</span>
                                <strong>${formatINR(progress.current)}</strong>
                            </div>
                            <div class="goal-stat">
                                <span>Remaining</span>
                                <strong>${formatINR(progress.remaining)}</strong>
                            </div>
                        </div>

                        <div class="progress-wrapper">
                            <div class="progress-meta">
                                <span>Progress</span>
                                <strong>${pctText}</strong>
                            </div>
                            <div class="progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${Math.round(progress.clampedPercent)}">
                                <div class="progress-fill${progress.completed ? ' is-complete' : ''}" style="width: ${progress.clampedPercent}%;"></div>
                            </div>
                        </div>

                        <div class="goal-actions">
                            <button type="button" class="action-btn action-btn-edit" data-action="contribute-goal" data-id="${escapeHTML(String(goal.id))}">+ Add Funds</button>
                            <button type="button" class="action-btn" data-action="edit-goal" data-id="${escapeHTML(String(goal.id))}">Edit</button>
                            <button type="button" class="action-btn action-btn-delete" data-action="delete-goal" data-id="${escapeHTML(String(goal.id))}">Delete</button>
                        </div>
                    </div>
                `;
            })
            .join('');
    }

    function wire() {
        dom.savingsGoalForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            setFeedback(dom.goalFormFeedback, '');

            const name = dom.goalName.value.trim();
            const targetAmount = Number(dom.goalTarget.value);
            const currentAmount = Number(dom.goalCurrent.value || 0);

            if (
                !name ||
                !Number.isFinite(targetAmount) ||
                targetAmount <= 0 ||
                !Number.isFinite(currentAmount) ||
                currentAmount < 0
            ) {
                setFeedback(
                    dom.goalFormFeedback,
                    'Enter goal name, positive target, and non-negative saved amount.',
                    'error'
                );
                return;
            }

            const submitBtn = dom.savingsGoalForm.querySelector('button[type="submit"]');
            if (submitBtn) submitBtn.disabled = true;

            try {
                const created = await apiRequest('/goals', {
                    method: 'POST',
                    body: { name, targetAmount, currentAmount }
                });
                state.savingsGoals.push({
                    id: String(created._id),
                    name: created.name || name,
                    targetAmount: Number(created.targetAmount) || targetAmount,
                    currentAmount: Number(created.currentAmount) || 0
                });
                dom.savingsGoalForm.reset();
                dom.goalCurrent.value = '0';

                setFeedback(dom.goalFormFeedback, 'Savings goal created.', 'success');
                onDataChanged();
                toast.show(`Savings goal "${name}" created.`, 'success');
            } catch (err) {
                setFeedback(dom.goalFormFeedback, err.message || 'Failed to create goal.', 'error');
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });

        dom.savingsGoalsList.addEventListener('click', (event) => {
            const btn = event.target.closest('button[data-action]');
            if (!btn) return;
            const id = String(btn.dataset.id || '');
            const action = btn.dataset.action;
            const goal = state.savingsGoals.find((g) => String(g.id) === id);
            if (!goal) return;

            if (action === 'delete-goal') {
                openConfirmModal({
                    title: 'Delete Savings Goal',
                    message: `Delete savings goal "${goal.name}"?`,
                    onConfirm: async () => {
                        try {
                            await apiRequest(`/goals/${encodeURIComponent(id)}`, {
                                method: 'DELETE'
                            });
                            state.savingsGoals = state.savingsGoals.filter((g) => String(g.id) !== id);
                            onDataChanged();
                            toast.show('Savings goal removed.', 'info');
                        } catch (err) {
                            toast.show(err.message || 'Unable to delete goal.', 'error');
                        }
                    }
                });
            }

            if (action === 'contribute-goal') {
                openEditModal({
                    title: `Add Funds to "${goal.name}"`,
                    fields: [
                        {
                            name: 'contribution',
                            label: 'Contribution Amount (₹)',
                            type: 'number',
                            min: 1,
                            step: 0.01,
                            placeholder: 'e.g., 5000',
                            required: true
                        }
                    ],
                    onSubmit: async (values) => {
                        const added = Number(values.contribution);
                        if (!Number.isFinite(added) || added <= 0) {
                            return 'Enter a positive contribution amount.';
                        }
                        try {
                            const updated = await apiRequest(`/goals/${encodeURIComponent(id)}/contribute`, {
                                method: 'POST',
                                body: { amount: added }
                            });
                            goal.currentAmount = Number(updated.currentAmount ?? (Number(goal.currentAmount) || 0) + added);
                            onDataChanged();
                            toast.show(`Added ${formatINR(added)} to "${goal.name}".`, 'success');
                            return null;
                        } catch (err) {
                            return err.message || 'Unable to add funds.';
                        }
                    }
                });
            }

            if (action === 'edit-goal') {
                openEditModal({
                    title: 'Edit Savings Goal',
                    fields: [
                        { name: 'name', label: 'Goal Name', value: goal.name, required: true },
                        {
                            name: 'targetAmount',
                            label: 'Target Amount (₹)',
                            type: 'number',
                            min: 1,
                            step: 0.01,
                            value: goal.targetAmount,
                            required: true
                        },
                        {
                            name: 'currentAmount',
                            label: 'Current Saved (₹)',
                            type: 'number',
                            min: 0,
                            step: 0.01,
                            value: goal.currentAmount,
                            required: true
                        }
                    ],
                    onSubmit: async (values) => {
                        const name = String(values.name || '').trim();
                        const targetAmount = Number(values.targetAmount);
                        const currentAmount = Number(values.currentAmount);
                        if (
                            !name ||
                            !Number.isFinite(targetAmount) ||
                            targetAmount <= 0 ||
                            !Number.isFinite(currentAmount) ||
                            currentAmount < 0
                        ) {
                            return 'Enter a valid name, positive target, and non-negative saved amount.';
                        }
                        try {
                            const updated = await apiRequest(`/goals/${encodeURIComponent(id)}`, {
                                method: 'PATCH',
                                body: { name, targetAmount, currentAmount }
                            });
                            goal.name = updated.name || name;
                            goal.targetAmount = Number(updated.targetAmount) || targetAmount;
                            goal.currentAmount = Number(updated.currentAmount ?? currentAmount);
                            onDataChanged();
                            toast.show('Savings goal updated.', 'success');
                            return null;
                        } catch (err) {
                            return err.message || 'Unable to update goal.';
                        }
                    }
                });
            }
        });
    }

    return { render, wire };
}
