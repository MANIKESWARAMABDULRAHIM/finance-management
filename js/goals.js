/**
 * Savings Goals Module: Create, update, add funds, delete, and visualize goal progress.
 */

import { saveSavingsGoals } from './storage.js';
import { calculateTotals, calculateSavingsGoalProgress } from './finance.js';
import { formatINR, generateId, escapeHTML, setFeedback } from './utils.js';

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
                            <button type="button" class="action-btn action-btn-edit" data-action="contribute-goal" data-id="${goal.id}">+ Add Funds</button>
                            <button type="button" class="action-btn" data-action="edit-goal" data-id="${goal.id}">Edit</button>
                            <button type="button" class="action-btn action-btn-delete" data-action="delete-goal" data-id="${goal.id}">Delete</button>
                        </div>
                    </div>
                `;
            })
            .join('');
    }

    function wire() {
        dom.savingsGoalForm.addEventListener('submit', (event) => {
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

            state.savingsGoals.push({ id: generateId(), name, targetAmount, currentAmount });
            saveSavingsGoals(state.savingsGoals);
            dom.savingsGoalForm.reset();
            dom.goalCurrent.value = '0';

            setFeedback(dom.goalFormFeedback, 'Savings goal created.', 'success');
            onDataChanged();
            toast.show(`Savings goal "${name}" created.`, 'success');
        });

        dom.savingsGoalsList.addEventListener('click', (event) => {
            const btn = event.target.closest('button[data-action]');
            if (!btn) return;
            const id = Number(btn.dataset.id);
            const action = btn.dataset.action;
            const goal = state.savingsGoals.find((g) => g.id === id);
            if (!goal) return;

            if (action === 'delete-goal') {
                openConfirmModal({
                    title: 'Delete Savings Goal',
                    message: `Delete savings goal "${goal.name}"?`,
                    onConfirm: () => {
                        state.savingsGoals = state.savingsGoals.filter((g) => g.id !== id);
                        saveSavingsGoals(state.savingsGoals);
                        onDataChanged();
                        toast.show('Savings goal removed.', 'info');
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
                    onSubmit: (values) => {
                        const added = Number(values.contribution);
                        if (!Number.isFinite(added) || added <= 0) {
                            return 'Enter a positive contribution amount.';
                        }
                        goal.currentAmount = (Number(goal.currentAmount) || 0) + added;
                        saveSavingsGoals(state.savingsGoals);
                        onDataChanged();
                        toast.show(`Added ${formatINR(added)} to "${goal.name}".`, 'success');
                        return null;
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
                    onSubmit: (values) => {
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
                        goal.name = name;
                        goal.targetAmount = targetAmount;
                        goal.currentAmount = currentAmount;
                        saveSavingsGoals(state.savingsGoals);
                        onDataChanged();
                        toast.show('Savings goal updated.', 'success');
                        return null;
                    }
                });
            }
        });
    }

    return { render, wire };
}
