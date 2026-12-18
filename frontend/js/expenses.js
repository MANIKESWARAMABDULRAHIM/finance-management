/**
 * Expense Management Module: Add, View, Edit, Delete, Search, Filter (Category & Date/Month),
 * Sort (Date & Amount), and Pagination persisted in MongoDB Atlas via /api/transactions.
 */

import { apiRequest } from './apiClient.js';
import { getUniqueCategories, filterAndSortExpenses } from './finance.js';
import {
    formatINR,
    formatDateDisplay,
    formatMonthLabel,
    getTodayISO,
    isValidISODate,
    escapeHTML,
    setFeedback,
    createPaginator,
    renderPaginationBar
} from './utils.js';

export function createExpenseController({ state, dom, toast, openEditModal, openConfirmModal, onDataChanged }) {
    const paginator = createPaginator(5);
    const filters = {
        search: '',
        category: 'all',
        month: 'all',
        exactDate: '',
        sortBy: 'date-desc'
    };

    function syncFilterOptions() {
        const categories = getUniqueCategories(state.expenses);
        dom.expenseFilterCategory.innerHTML = '<option value="all">All Categories</option>';
        categories.forEach((cat) => {
            const opt = document.createElement('option');
            opt.value = cat;
            opt.textContent = cat;
            dom.expenseFilterCategory.appendChild(opt);
        });

        if (categories.some((c) => c.toLowerCase() === filters.category.toLowerCase())) {
            dom.expenseFilterCategory.value = filters.category;
        } else {
            filters.category = 'all';
            dom.expenseFilterCategory.value = 'all';
        }

        const monthSet = new Set();
        state.expenses.forEach((exp) => {
            if (typeof exp.date === 'string' && /^\d{4}-\d{2}/.test(exp.date)) {
                monthSet.add(exp.date.slice(0, 7));
            }
        });
        const months = Array.from(monthSet).sort((a, b) => b.localeCompare(a));

        dom.expenseFilterMonth.innerHTML = '<option value="all">All Months</option>';
        months.forEach((m) => {
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = formatMonthLabel(m);
            dom.expenseFilterMonth.appendChild(opt);
        });

        if (months.includes(filters.month)) {
            dom.expenseFilterMonth.value = filters.month;
        } else {
            filters.month = 'all';
            dom.expenseFilterMonth.value = 'all';
        }
    }

    function render() {
        syncFilterOptions();

        const filtered = filterAndSortExpenses(state.expenses, filters);
        const totalCount = state.expenses.length;

        dom.expenseTotalBadge.textContent =
            filtered.length === totalCount
                ? `${totalCount} ${totalCount === 1 ? 'record' : 'records'}`
                : `${filtered.length} of ${totalCount} shown`;

        if (totalCount === 0) {
            dom.expenseRecords.innerHTML = `
                <div class="empty-state">
                    <strong>No expense records yet</strong>
                    <p>Log an expense above to unlock search, filtering, budgets, and analytics.</p>
                </div>
            `;
            dom.expensePagination.innerHTML = '';
            return;
        }

        if (filtered.length === 0) {
            dom.expenseRecords.innerHTML = `
                <div class="empty-state">
                    <strong>No matching expenses found</strong>
                    <p>Adjust your search text or reset filters to view all expenses.</p>
                </div>
            `;
            dom.expensePagination.innerHTML = '';
            return;
        }

        const pageData = paginator.paginate(filtered);
        const rowsHtml = pageData.items
            .map(
                (expense) => `
                <tr>
                    <td><span class="category-tag">${escapeHTML(expense.category)}</span></td>
                    <td>${escapeHTML(expense.description)}</td>
                    <td>${escapeHTML(formatDateDisplay(expense.date))}</td>
                    <td class="td-amount is-expense">-${formatINR(expense.amount)}</td>
                    <td>
                        <div class="table-actions">
                            <button type="button" class="action-btn action-btn-edit" data-action="edit-expense" data-id="${escapeHTML(String(expense.id))}">Edit</button>
                            <button type="button" class="action-btn action-btn-delete" data-action="delete-expense" data-id="${escapeHTML(String(expense.id))}">Delete</button>
                        </div>
                    </td>
                </tr>
            `
            )
            .join('');

        dom.expenseRecords.innerHTML = `
            <div class="table-wrapper">
                <table class="finance-table">
                    <thead>
                        <tr>
                            <th>Category</th>
                            <th>Description</th>
                            <th>Date</th>
                            <th>Amount</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `;

        renderPaginationBar(dom.expensePagination, pageData, (nextPage) => {
            paginator.setPage(nextPage);
            render();
        });
    }

    function wire() {
        dom.expenseForm.addEventListener('submit', async (event) => {
            event.preventDefault();
            setFeedback(dom.expenseFormFeedback, '');

            const category = dom.expenseCategory.value.trim();
            const amount = Number(dom.expenseAmount.value);
            const date = dom.expenseDate.value;
            const description = dom.expenseDescription.value.trim();

            if (!category || !description || !Number.isFinite(amount) || amount <= 0 || !isValidISODate(date)) {
                setFeedback(
                    dom.expenseFormFeedback,
                    'Please enter category, positive amount, valid date, and description.',
                    'error'
                );
                return;
            }

            const submitBtn = dom.expenseForm.querySelector('button[type="submit"]');
            if (submitBtn) submitBtn.disabled = true;

            try {
                const created = await apiRequest('/transactions', {
                    method: 'POST',
                    body: {
                        type: 'expense',
                        category,
                        description,
                        amount,
                        date
                    }
                });
                state.expenses.push({
                    id: String(created._id),
                    category: created.category || category,
                    description: created.description || description,
                    amount: Number(created.amount) || amount,
                    date: created.date || date
                });
                paginator.reset();
                dom.expenseForm.reset();
                dom.expenseDate.value = getTodayISO();

                setFeedback(dom.expenseFormFeedback, 'Expense record added.', 'success');
                onDataChanged();
                toast.show(`Logged expense: ${formatINR(amount)}`, 'success');
            } catch (err) {
                setFeedback(dom.expenseFormFeedback, err.message || 'Failed to add expense.', 'error');
            } finally {
                if (submitBtn) submitBtn.disabled = false;
            }
        });

        dom.expenseSearch.addEventListener('input', (event) => {
            filters.search = event.target.value;
            paginator.reset();
            render();
        });

        dom.expenseFilterCategory.addEventListener('change', (event) => {
            filters.category = event.target.value;
            paginator.reset();
            render();
        });

        dom.expenseFilterMonth.addEventListener('change', (event) => {
            filters.month = event.target.value;
            paginator.reset();
            render();
        });

        dom.expenseFilterDate.addEventListener('change', (event) => {
            filters.exactDate = event.target.value;
            paginator.reset();
            render();
        });

        dom.expenseSortBy.addEventListener('change', (event) => {
            filters.sortBy = event.target.value;
            paginator.reset();
            render();
        });

        dom.clearExpenseFilters.addEventListener('click', () => {
            filters.search = '';
            filters.category = 'all';
            filters.month = 'all';
            filters.exactDate = '';
            filters.sortBy = 'date-desc';

            dom.expenseSearch.value = '';
            dom.expenseFilterCategory.value = 'all';
            dom.expenseFilterMonth.value = 'all';
            dom.expenseFilterDate.value = '';
            dom.expenseSortBy.value = 'date-desc';
            paginator.reset();
            render();
        });

        dom.expenseRecords.addEventListener('click', (event) => {
            const btn = event.target.closest('button[data-action]');
            if (!btn) return;
            const id = String(btn.dataset.id || '');
            const action = btn.dataset.action;

            if (action === 'delete-expense') {
                const target = state.expenses.find((item) => String(item.id) === id);
                if (!target) return;
                openConfirmModal({
                    title: 'Delete Expense Record',
                    message: `Remove "${target.description}" (${formatINR(target.amount)})?`,
                    onConfirm: async () => {
                        try {
                            await apiRequest(`/transactions/${encodeURIComponent(id)}`, {
                                method: 'DELETE'
                            });
                            state.expenses = state.expenses.filter((item) => String(item.id) !== id);
                            onDataChanged();
                            toast.show('Expense record deleted.', 'info');
                        } catch (err) {
                            toast.show(err.message || 'Unable to delete expense.', 'error');
                        }
                    }
                });
            }

            if (action === 'edit-expense') {
                const target = state.expenses.find((item) => String(item.id) === id);
                if (!target) return;
                openEditModal({
                    title: 'Edit Expense Record',
                    fields: [
                        { name: 'category', label: 'Category', value: target.category, required: true },
                        { name: 'description', label: 'Description', value: target.description, required: true },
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
                        const category = String(values.category || '').trim();
                        const description = String(values.description || '').trim();
                        const amount = Number(values.amount);
                        const date = String(values.date || '').trim();
                        if (!category || !description || !Number.isFinite(amount) || amount <= 0 || !isValidISODate(date)) {
                            return 'Enter valid category, description, positive amount, and date.';
                        }
                        try {
                            const updated = await apiRequest(`/transactions/${encodeURIComponent(id)}`, {
                                method: 'PATCH',
                                body: { category, description, amount, date }
                            });
                            target.category = updated.category || category;
                            target.description = updated.description || description;
                            target.amount = Number(updated.amount) || amount;
                            target.date = updated.date || date;
                            onDataChanged();
                            toast.show('Expense record updated.', 'success');
                            return null;
                        } catch (err) {
                            return err.message || 'Unable to update expense.';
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
