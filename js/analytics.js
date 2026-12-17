/**
 * Financial Analytics & Exchange Rate Fetch API Module.
 */

import {
    calculateTotals,
    evaluateFinancialHealth,
    computeMonthlyAnalytics,
    computeExpenseCategoryBreakdown
} from './finance.js';
import {
    renderMonthlyComparisonChart,
    renderSavingsTrendChart,
    renderCategoryDonutChart,
    renderBudgetUtilizationVisual,
    renderSavingsGoalsVisual
} from './charts.js';
import { fetchLiveExchangeRates, getCachedExchangeRates } from './api.js';
import { formatINR, escapeHTML } from './utils.js';

export function createAnalyticsController({ state, dom, toast }) {
    function renderFxRates() {
        if (!state.fxRates) {
            dom.fxRatesGrid.innerHTML = '';
            return;
        }

        const { availableBalance } = calculateTotals(
            state.incomes,
            state.expenses,
            state.savingsGoals
        );
        const customInput = dom.fxAmountInput.value.trim();
        const baseInr =
            customInput !== '' && Number.isFinite(Number(customInput)) && Number(customInput) >= 0
                ? Number(customInput)
                : Math.max(0, availableBalance);

        dom.fxRatesGrid.innerHTML = Object.entries(state.fxRates)
            .map(([code, rate]) => {
                const converted = baseInr * rate;
                let formatted = converted.toFixed(2);
                try {
                    formatted = new Intl.NumberFormat('en-US', {
                        style: 'currency',
                        currency: code,
                        maximumFractionDigits: code === 'JPY' ? 0 : 2
                    }).format(converted);
                } catch {
                    formatted = `${code} ${converted.toFixed(2)}`;
                }
                return `
                    <div class="fx-card">
                        <span class="fx-code">${escapeHTML(code)}</span>
                        <strong class="fx-rate-value">${escapeHTML(formatted)}</strong>
                        <span class="fx-unit-rate">1 INR = ${rate.toFixed(4)} ${escapeHTML(code)}</span>
                    </div>
                `;
            })
            .join('');
    }

    async function handleFetchRates(forceRefresh = true) {
        dom.fetchRatesBtn.disabled = true;
        dom.fetchRatesBtn.textContent = 'Loading...';
        dom.fxStatusText.classList.remove('is-error');
        dom.fxStatusText.textContent = 'Fetching live INR exchange rates...';

        const result = await fetchLiveExchangeRates({ forceRefresh });

        dom.fetchRatesBtn.disabled = false;
        dom.fetchRatesBtn.textContent = 'Fetch Live Rates';

        if (result.ok) {
            state.fxRates = result.rates;
            state.fxUpdatedUtc = result.updatedUtc;
            const sourceLabel = result.source === 'session-cache' ? 'Session cache' : 'Live API';
            dom.fxStatusText.textContent = `${sourceLabel} • Last updated: ${result.updatedUtc}`;
            renderFxRates();
            if (forceRefresh) {
                toast.show('Live INR exchange rates updated.', 'success');
            }
        } else {
            dom.fxStatusText.classList.add('is-error');
            if (result.cachedRates) {
                state.fxRates = result.cachedRates;
                dom.fxStatusText.textContent = `Offline/API error (${result.error}). Showing cached rates.`;
                renderFxRates();
            } else {
                dom.fxStatusText.textContent = `Unable to reach exchange API: ${result.error}`;
            }
            toast.show('Exchange API unavailable. Core finance features remain active.', 'warning');
        }
    }

    function render() {
        const monthlyData = computeMonthlyAnalytics(state.incomes, state.expenses);
        const categoryData = computeExpenseCategoryBreakdown(state.expenses);
        const totals = calculateTotals(state.incomes, state.expenses, state.savingsGoals);

        if (dom.summaryTotalIncome) {
            dom.summaryTotalIncome.textContent = formatINR(totals.totalIncome);
            dom.summaryTotalExpenses.textContent = formatINR(totals.totalExpenses);
            dom.summaryTotalSavings.textContent = formatINR(totals.totalSavings);
            dom.summaryAvailableBalance.textContent = formatINR(totals.availableBalance);
            dom.summaryAvailableBalance.classList.toggle('is-negative', totals.availableBalance < 0);
            dom.summaryAccountBalance.textContent = formatINR(totals.totalAccountBalance);
            dom.summaryAccountBalance.classList.toggle('is-negative', totals.totalAccountBalance < 0);
        }

        if (dom.financialHealthCard) {
            const health = evaluateFinancialHealth(totals);
            dom.financialHealthCard.className = `health-status-card is-${health.tier}`;
            dom.healthStatusImg.src = health.imageSrc;
            dom.healthStatusImg.alt = `${health.badge} financial status indicator`;
            dom.healthStatusBadge.textContent = health.badge;
            dom.healthExpenseRatioText.textContent = `Expense ratio: ${health.expenseRatio.toFixed(1)}%`;
            dom.healthStatusTitle.textContent = health.title;
            dom.healthStatusMessage.textContent = health.message;
        }

        dom.kpiMonthsTracked.textContent = String(monthlyData.length);
        const avgSavings =
            monthlyData.length > 0
                ? monthlyData.reduce((sum, m) => sum + m.savings, 0) / monthlyData.length
                : 0;
        dom.kpiAvgSavings.textContent = formatINR(avgSavings);
        dom.kpiAvgSavings.classList.toggle('is-negative', avgSavings < 0);
        dom.kpiSavingsRate.textContent = `${totals.savingsRate.toFixed(1)}%`;

        renderMonthlyComparisonChart(dom.monthlyChartContainer, monthlyData, dom.chartTooltip);
        renderSavingsTrendChart(dom.savingsTrendContainer, monthlyData, dom.trendTooltip);
        renderCategoryDonutChart(dom.categoryDonutContainer, dom.categoryDonutLegend, categoryData);
        renderBudgetUtilizationVisual(dom.analyticsBudgetVisual, state.expenses, state.budgets);
        renderSavingsGoalsVisual(dom.analyticsGoalsVisual, state.savingsGoals);

        if (monthlyData.length === 0) {
            dom.monthlySummaryTableContainer.innerHTML = `
                <div class="empty-state compact">
                    <p>Monthly cashflow rows will appear once income or expense records exist.</p>
                </div>
            `;
        } else {
            const rowsHtml = [...monthlyData]
                .reverse()
                .map(
                    (m) => `
                    <tr>
                        <td><strong>${escapeHTML(m.label)}</strong></td>
                        <td class="td-amount is-income">${formatINR(m.income)}</td>
                        <td class="td-amount is-expense">${formatINR(m.expenses)}</td>
                        <td class="td-amount ${m.savings >= 0 ? 'is-income' : 'is-expense'}">${formatINR(m.savings)}</td>
                    </tr>
                `
                )
                .join('');

            dom.monthlySummaryTableContainer.innerHTML = `
                <div class="table-wrapper">
                    <table class="finance-table">
                        <thead>
                            <tr>
                                <th>Month</th>
                                <th>Income</th>
                                <th>Expenses</th>
                                <th>Savings</th>
                            </tr>
                        </thead>
                        <tbody>${rowsHtml}</tbody>
                    </table>
                </div>
            `;
        }

        renderFxRates();
    }

    function wire() {
        const cachedFx = getCachedExchangeRates();
        if (cachedFx) {
            state.fxRates = cachedFx.rates;
            state.fxUpdatedUtc = cachedFx.updatedUtc;
            dom.fxStatusText.textContent = `Session cache active • Last updated: ${cachedFx.updatedUtc}`;
        }

        dom.fetchRatesBtn.addEventListener('click', () => handleFetchRates(true));
        dom.fxAmountInput.addEventListener('input', renderFxRates);
    }

    return { render, wire };
}
