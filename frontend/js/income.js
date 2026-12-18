/**
 * Income Management Module: Add, View, Search, Sort, Edit, Delete, and Pagination
 * persisted in MongoDB Atlas via /api/transactions.
 */

import { apiRequest } from './apiClient.js';
import { filterAndSortIncomes } from './finance.js';
import {
    formatINR,
    formatDateDisplay,
    getTodayISO,
    isValidISODate,
    escapeHTML,
    setFeedback,
    createPaginator,
    renderPaginationBar
} from './utils.js';

export function createIncomeController({ state, dom, toast, openEditModal, openConfirmModal, onDataChanged }) {
    const paginator = createPaginator(5);
    const filters = { search: '', sortBy: 'date-desc' };

    function render() {
        const filtered = filterAndSortIncomes(state.incomes, filters);
        const total = state.incomes.length;

        dom.incomeTotalBadge.textContent =
            filtered.length === total
                ? `${total} ${total === 1 ? 'record' : 'records'}`
                : `${filtered.length} of ${total} shown`;

        if (total === 0) {
            dom.incomeRecords.innerHTML = `
                <div class="empty-state">
                    <strong>No income records yet</strong>
                    <p>Add your salary, freelance, or other income above.</p>
                </div>
            `;
            dom.incomePagination.innerHTML = '';
            return;
        }

        if (filtered.length === 0) {
            dom.incomeRecords.innerHTML = `
                <div class="empty-state">
                    <strong>No matching income records</strong>
                    <p>Try a different search keyword.</p>
                </div>
            `;
            dom.incomePagination.innerHTML = '';
            return;
        }

        const pageData = paginator.paginate(filtered);
        const rowsHtml = pageData.items
            .map(
                (income) => `
                <tr>
                    <td><strong>${escapeHTML(income.source)}</strong></td>
                    <td>${escapeHTML(formatDateDisplay(income.date))}</td>
                    <td class="td-amount is-income">+${formatINR(income.amount)}</td>
                    <td>
                        <div class="table-actions">
                            <button type="button" class="action-btn action-btn-edit" data-action="edit-income" data-id="${escapeHTML(String(income.id))}">Edit</button>
                            <button type="button" class="action-btn action-btn-delete" data-action="delete-income" data-id="${escapeHTML(String(income.id))}">Delete</button>
                        </div>
                    </td>
                </tr>
            `
            )
            .join('');

        dom.incomeRecords.innerHTML = `
            <div class="table-wrapper">
                <table class="finance-table">
                    <thead>
                        <tr>
                            <th>Income Source</th>
                            <th>Date</th>
                            <th>Amount</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;

        renderPaginationBar(dom.incomePagination, pageData, (nextPage) => {
            paginator.setPage(nextPage);
            render();
        });
    }

    function wire() {
        dom.incomeForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            setFeedback(dom.incomeFormFeedback, '');

            const source = dom.incomeSource.value.trim();
            const amount = Number(dom.incomeAmount.value);
            const date = dom.incomeDate.value;

            if (!source || !Number.isFinite(amount) || amount <= 0 || !isValidISODate(date)) {
                setFeedback(
                    dom.incomeFormFeedback,
                    'Please enter a valid income source, positive amount, and date.',
                    'error'
                );
                return;
            }

            const submitBtn = dom.incomeForm.querySelector('button[type="submit"]');
            if (submitBtn) submitBtn.disabled = true;

            try {
                const created = await apiRequest('/transactions', {
                    method: 'POST',
                    body: {
                        type: 'income',
                        category: source,
                        source,
                        description: source,
                        amount,
                        date
                    }
                });
                state.incomes.push({
                    id: String(created._id),
                    source: created.source || source,
                    amount: Number(created.amount) || amount,
                    date: created.date || date
                });
                paginator.reset();
                dom.incomeForm.reset();
                dom.incomeDate.value = getTodayISO();

                setFeedback(dom.incomeFormFeedback, 'Income record added.', 'success');
                onDataChanged();
                toast.show(`Added income: ${formatINR(amount)}`, 'success');
            } catch (err) {
                setFeedback(dom.incomeFormFeedback, err.message || 'Failed to add income.', 'error');
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });

        dom.incomeSearch.addEventListener('input', (event) => {
            filters.search = event.target.value;
            paginator.reset();
            render();
        });

        dom.incomeSortBy.addEventListener('change', (event) => {
            filters.sortBy = event.target.value;
            paginator.reset();
            render();
        });

        dom.incomeRecords.addEventListener('click', (event) => {
            const btn = event.target.closest('button[data-action]');
            if (!btn) return;
            const id = String(btn.dataset.id || '');
            const action = btn.dataset.action;

            if (action === 'delete-income') {
                const target = state.incomes.find((item) => String(item.id) === id);
                if (!target) return;
                openConfirmModal({
                    title: 'Delete Income Record',
                    message: `Remove "${target.source}" (${formatINR(target.amount)})?`,
                    onConfirm: async () => {
                        try {
                            await apiRequest(`/transactions/${encodeURIComponent(id)}`, {
                                method: 'DELETE'
                            });
                            state.incomes = state.incomes.filter((item) => String(item.id) !== id);
                            onDataChanged();
                            toast.show('Income record deleted.', 'info');
                        } catch (err) {
                            toast.show(err.message || 'Unable to delete income record.', 'error');
                        }
                    }
                });
            }

            if (action === 'edit-income') {
                const target = state.incomes.find((item) => String(item.id) === id);
                if (!target) return;
                openEditModal({
                    title: 'Edit Income Record',
                    fields: [
                        { name: 'source', label: 'Income Source', value: target.source, required: true },
                        {
                            name: 'amount',
                            label: 'Amount (₹)',
                            type: 'number',
                            min: 0.01,
                            step: 0.01,
                            value: target.amount,
                            required: true
                        },
                        { name: 'date', label: 'Date', type: 'date', value: target.date, required: true }
                    ],
                    onSubmit: async (values) => {
                        const source = String(values.source || '').trim();
                        const amount = Number(values.amount);
                        const date = String(values.date || '').trim();
                        if (!source || !Number.isFinite(amount) || amount <= 0 || !isValidISODate(date)) {
                            return 'Enter a valid source, positive amount, and date.';
                        }
                        try {
                            const updated = await apiRequest(`/transactions/${encodeURIComponent(id)}`, {
                                method: 'PATCH',
                                body: {
                                    category: source,
                                    source,
                                    description: source,
                                    amount,
                                    date
                                }
                            });
                            target.source = updated.source || source;
                            target.amount = Number(updated.amount) || amount;
                            target.date = updated.date || date;
                            onDataChanged();
                            toast.show('Income record updated.', 'success');
                            return null;
                        } catch (err) {
                            return err.message || 'Unable to update income record.';
                        }
                    }
                });
            }
        });
    }

    return {
        render,
        wire,
        resetPagination() {
            paginator.reset();
        }
    };
}
