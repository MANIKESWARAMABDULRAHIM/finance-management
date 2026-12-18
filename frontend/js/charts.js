/**
 * Pure Vanilla JS + SVG + CSS chart renderer.
 * Renders:
 * 1. Monthly Income vs. Expense Comparison (Grouped Bar Chart)
 * 2. Monthly Savings Trend (Line & Area Chart)
 * 3. Expense Breakdown by Category (Donut Chart)
 * 4. Budget Utilization & Savings Goal Progress visuals
 */

import { formatINR, formatCompactINR, formatMonthLabel, escapeHTML } from './utils.js';
import { calculateMonthlyBudgetStatus, calculateSavingsGoalProgress } from './finance.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

function createSvgElement(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    Object.entries(attrs).forEach(([key, value]) => {
        el.setAttribute(key, String(value));
    });
    return el;
}

function positionTooltip(tooltipEl, container, event, label, detail) {
    if (!tooltipEl) return;
    tooltipEl.hidden = false;
    tooltipEl.innerHTML = `<strong>${escapeHTML(label)}</strong><span>${escapeHTML(detail)}</span>`;
    const rect = container.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    tooltipEl.style.left = `${Math.min(Math.max(8, rect.width - 175), Math.max(8, x + 12))}px`;
    tooltipEl.style.top = `${Math.max(8, y - 48)}px`;
}

export function renderMonthlyComparisonChart(container, monthlyData, tooltipEl) {
    if (!container) return;
    container.innerHTML = '';

    if (!Array.isArray(monthlyData) || monthlyData.length === 0) {
        container.innerHTML = `
            <div class="chart-empty-state">
                <p class="empty-title">No cashflow data yet</p>
                <p class="empty-subtitle">Add income or expense records to compare monthly cashflow.</p>
            </div>
        `;
        return;
    }

    const displayData = monthlyData.slice(-6);
    const width = 640;
    const height = 270;
    const pad = { top: 22, right: 18, bottom: 42, left: 66 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    let maxVal = 0;
    displayData.forEach((d) => {
        maxVal = Math.max(maxVal, d.income, d.expenses);
    });
    if (maxVal <= 0) maxVal = 1000;

    const yScale = (val) => pad.top + ((maxVal - val) / maxVal) * plotH;
    const zeroY = yScale(0);

    const svg = createSvgElement('svg', {
        viewBox: `0 0 ${width} ${height}`,
        class: 'analytics-svg',
        role: 'img',
        'aria-label': 'Monthly income and expense comparison chart'
    });

    const ticks = 4;
    for (let i = 0; i <= ticks; i += 1) {
        const val = (maxVal * i) / ticks;
        const y = yScale(val);
        svg.appendChild(
            createSvgElement('line', {
                x1: pad.left,
                x2: width - pad.right,
                y1: y,
                y2: y,
                class: i === 0 ? 'chart-axis-zero' : 'chart-grid-line'
            })
        );
        const label = createSvgElement('text', {
            x: pad.left - 10,
            y: y + 4,
            'text-anchor': 'end',
            class: 'chart-axis-label'
        });
        label.textContent = formatCompactINR(val);
        svg.appendChild(label);
    }

    const groupWidth = plotW / displayData.length;
    const barGap = 8;
    const barWidth = Math.min(28, Math.max(12, (groupWidth * 0.56 - barGap) / 2));
    const totalBarsW = barWidth * 2 + barGap;

    displayData.forEach((month, idx) => {
        const startX = pad.left + idx * groupWidth + (groupWidth - totalBarsW) / 2;
        const pair = [
            { name: 'Income', value: month.income, cls: 'bar-income' },
            { name: 'Expenses', value: month.expenses, cls: 'bar-expense' }
        ];

        pair.forEach((item, pIdx) => {
            const x = startX + pIdx * (barWidth + barGap);
            const valY = yScale(item.value);
            const barH = Math.max(2, zeroY - valY);
            const rect = createSvgElement('rect', {
                x,
                y: valY,
                width: barWidth,
                height: barH,
                rx: 5,
                class: `chart-bar ${item.cls}`
            });
            rect.addEventListener('mouseenter', (e) =>
                positionTooltip(tooltipEl, container, e, month.label, `${item.name}: ${formatINR(item.value)}`)
            );
            rect.addEventListener('mousemove', (e) =>
                positionTooltip(tooltipEl, container, e, month.label, `${item.name}: ${formatINR(item.value)}`)
            );
            rect.addEventListener('mouseleave', () => {
                if (tooltipEl) tooltipEl.hidden = true;
            });
            svg.appendChild(rect);
        });

        const xLabel = createSvgElement('text', {
            x: pad.left + idx * groupWidth + groupWidth / 2,
            y: height - 14,
            'text-anchor': 'middle',
            class: 'chart-axis-label'
        });
        xLabel.textContent = month.label;
        svg.appendChild(xLabel);
    });

    container.appendChild(svg);
}

export function renderSavingsTrendChart(container, monthlyData, tooltipEl) {
    if (!container) return;
    container.innerHTML = '';

    if (!Array.isArray(monthlyData) || monthlyData.length === 0) {
        container.innerHTML = `
            <div class="chart-empty-state">
                <p class="empty-title">No savings trend yet</p>
                <p class="empty-subtitle">Monthly net savings trends will plot automatically from your transactions.</p>
            </div>
        `;
        return;
    }

    const displayData = monthlyData.slice(-6);
    const width = 640;
    const height = 270;
    const pad = { top: 24, right: 24, bottom: 42, left: 66 };
    const plotW = width - pad.left - pad.right;
    const plotH = height - pad.top - pad.bottom;

    let maxVal = 0;
    let minVal = 0;
    displayData.forEach((d) => {
        maxVal = Math.max(maxVal, d.savings);
        minVal = Math.min(minVal, d.savings);
    });
    if (maxVal === minVal) {
        maxVal += 1000;
        minVal = Math.min(0, minVal);
    }

    const range = maxVal - minVal || 1000;
    const yScale = (val) => pad.top + ((maxVal - val) / range) * plotH;
    const zeroY = yScale(Math.min(Math.max(0, minVal), maxVal));

    const svg = createSvgElement('svg', {
        viewBox: `0 0 ${width} ${height}`,
        class: 'analytics-svg',
        role: 'img',
        'aria-label': 'Monthly savings trend chart'
    });

    const defs = createSvgElement('defs');
    const grad = createSvgElement('linearGradient', {
        id: 'savingsAreaGrad',
        x1: '0',
        y1: '0',
        x2: '0',
        y2: '1'
    });
    grad.appendChild(createSvgElement('stop', { offset: '0%', 'stop-color': '#2563eb', 'stop-opacity': '0.28' }));
    grad.appendChild(createSvgElement('stop', { offset: '100%', 'stop-color': '#2563eb', 'stop-opacity': '0.02' }));
    defs.appendChild(grad);
    svg.appendChild(defs);

    const ticks = 4;
    for (let i = 0; i <= ticks; i += 1) {
        const val = minVal + (range * i) / ticks;
        const y = yScale(val);
        svg.appendChild(
            createSvgElement('line', {
                x1: pad.left,
                x2: width - pad.right,
                y1: y,
                y2: y,
                class: Math.abs(val) < 0.01 ? 'chart-axis-zero' : 'chart-grid-line'
            })
        );
        const label = createSvgElement('text', {
            x: pad.left - 10,
            y: y + 4,
            'text-anchor': 'end',
            class: 'chart-axis-label'
        });
        label.textContent = formatCompactINR(val);
        svg.appendChild(label);
    }

    const stepX = displayData.length > 1 ? plotW / (displayData.length - 1) : 0;
    const points = displayData.map((d, idx) => ({
        x: displayData.length === 1 ? pad.left + plotW / 2 : pad.left + idx * stepX,
        y: yScale(d.savings),
        data: d
    }));

    if (points.length > 1) {
        const linePath = points
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
            .join(' ');
        const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${zeroY.toFixed(1)} L ${points[0].x.toFixed(1)} ${zeroY.toFixed(1)} Z`;

        svg.appendChild(createSvgElement('path', { d: areaPath, fill: 'url(#savingsAreaGrad)', class: 'trend-area' }));
        svg.appendChild(createSvgElement('path', { d: linePath, fill: 'none', class: 'trend-line' }));
    }

    points.forEach((pt) => {
        const dot = createSvgElement('circle', {
            cx: pt.x,
            cy: pt.y,
            r: 5.5,
            class: pt.data.savings >= 0 ? 'trend-point' : 'trend-point is-negative'
        });
        dot.addEventListener('mouseenter', (e) =>
            positionTooltip(tooltipEl, container, e, pt.data.label, `Net Savings: ${formatINR(pt.data.savings)}`)
        );
        dot.addEventListener('mousemove', (e) =>
            positionTooltip(tooltipEl, container, e, pt.data.label, `Net Savings: ${formatINR(pt.data.savings)}`)
        );
        dot.addEventListener('mouseleave', () => {
            if (tooltipEl) tooltipEl.hidden = true;
        });
        svg.appendChild(dot);

        const xLabel = createSvgElement('text', {
            x: pt.x,
            y: height - 14,
            'text-anchor': 'middle',
            class: 'chart-axis-label'
        });
        xLabel.textContent = pt.data.label;
        svg.appendChild(xLabel);
    });

    container.appendChild(svg);
}

export function renderCategoryDonutChart(svgContainer, legendContainer, categories) {
    if (!svgContainer || !legendContainer) return;
    svgContainer.innerHTML = '';
    legendContainer.innerHTML = '';

    if (!Array.isArray(categories) || categories.length === 0) {
        svgContainer.innerHTML = `
            <div class="chart-empty-state">
                <p class="empty-title">No expense breakdown</p>
                <p class="empty-subtitle">Add expenses to view spending share by category.</p>
            </div>
        `;
        return;
    }

    const totalSpent = categories.reduce((sum, item) => sum + item.amount, 0);
    const size = 200;
    const center = size / 2;
    const radius = 70;
    const strokeWidth = 26;
    const circumference = 2 * Math.PI * radius;

    const svg = createSvgElement('svg', {
        viewBox: `0 0 ${size} ${size}`,
        class: 'donut-svg',
        role: 'img',
        'aria-label': 'Expense distribution by category'
    });

    svg.appendChild(
        createSvgElement('circle', {
            cx: center,
            cy: center,
            r: radius,
            fill: 'none',
            'stroke-width': strokeWidth,
            class: 'donut-track'
        })
    );

    let accumulatedLength = 0;
    categories.forEach((cat) => {
        const segmentLength = totalSpent > 0 ? (cat.amount / totalSpent) * circumference : 0;
        svg.appendChild(
            createSvgElement('circle', {
                cx: center,
                cy: center,
                r: radius,
                fill: 'none',
                stroke: cat.color,
                'stroke-width': strokeWidth,
                'stroke-dasharray': `${segmentLength} ${circumference}`,
                'stroke-dashoffset': `${-accumulatedLength}`,
                transform: `rotate(-90 ${center} ${center})`,
                class: 'donut-segment'
            })
        );
        accumulatedLength += segmentLength;

        const legendItem = document.createElement('li');
        legendItem.className = 'donut-legend-item';
        legendItem.innerHTML = `
            <span class="legend-swatch" style="background:${cat.color}"></span>
            <span class="legend-name">${escapeHTML(cat.category)}</span>
            <span class="legend-meta">${formatINR(cat.amount)} (${cat.percentage.toFixed(1)}%)</span>
        `;
        legendContainer.appendChild(legendItem);
    });

    const centerTotal = document.createElement('div');
    centerTotal.className = 'donut-center-label';
    centerTotal.innerHTML = `
        <small>Total Spent</small>
        <strong>${formatCompactINR(totalSpent)}</strong>
    `;

    svgContainer.appendChild(svg);
    svgContainer.appendChild(centerTotal);
}

export function renderBudgetUtilizationVisual(container, expenses, budgets) {
    if (!container) return;
    const monthKeys = Object.keys(budgets || {}).sort((a, b) => b.localeCompare(a));

    if (monthKeys.length === 0) {
        container.innerHTML = `
            <div class="chart-empty-state">
                <p class="empty-title">No monthly budgets configured</p>
                <p class="empty-subtitle">Create a budget in Monthly Budgets to track utilization here.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = monthKeys
        .slice(0, 4)
        .map((monthKey) => {
            const st = calculateMonthlyBudgetStatus(expenses, budgets, monthKey);
            const pct = Math.round(st.rawPercent);
            const fillClass =
                st.status === 'exceeded'
                    ? 'is-exceeded'
                    : st.status === 'warning'
                    ? 'is-warning'
                    : '';

            return `
                <div class="analytics-bar-row">
                    <div class="analytics-bar-head">
                        <span>${escapeHTML(formatMonthLabel(monthKey))}</span>
                        <strong>${formatINR(st.spent)} / ${formatINR(st.budgetAmount)} (${pct}%)</strong>
                    </div>
                    <div class="progress-track">
                        <div class="progress-fill ${fillClass}" style="width: ${st.clampedPercent}%;"></div>
                    </div>
                </div>
            `;
        })
        .join('');
}

export function renderSavingsGoalsVisual(container, goals) {
    if (!container) return;
    if (!Array.isArray(goals) || goals.length === 0) {
        container.innerHTML = `
            <div class="chart-empty-state">
                <p class="empty-title">No savings goals yet</p>
                <p class="empty-subtitle">Add goals in Savings Goals to visualize target progress here.</p>
            </div>
        `;
        return;
    }

    container.innerHTML = goals
        .slice(0, 4)
        .map((goal) => {
            const progress = calculateSavingsGoalProgress(goal);
            const pct = progress.rawPercent.toFixed(1);
            return `
                <div class="analytics-bar-row">
                    <div class="analytics-bar-head">
                        <span>${escapeHTML(goal.name)}</span>
                        <strong>${formatINR(progress.current)} / ${formatINR(progress.target)} (${pct}%)</strong>
                    </div>
                    <div class="progress-track">
                        <div class="progress-fill${progress.completed ? ' is-complete' : ''}" style="width: ${progress.clampedPercent}%;"></div>
                    </div>
                </div>
            `;
        })
        .join('');
}
