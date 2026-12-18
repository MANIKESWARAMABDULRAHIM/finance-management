/**
 * Pure financial business logic preserved from UDYVEXA SmartFinance.
 * Rules:
 * - Total Account Balance = Total Income - Total Expenses
 * - Total Savings = Sum of currentAmount across all Savings Goals
 * - Available Balance = Total Account Balance - Total Savings
 * - Savings contributions are NOT treated as expenses or subtracted twice.
 */

export interface FinancialTotals {
  totalIncome: number;
  totalExpenses: number;
  totalSavings: number;
  totalAccountBalance: number;
  availableBalance: number;
  savingsRate: number;
}

export type HealthTier = 'neutral' | 'healthy' | 'good' | 'warning' | 'danger';

export interface FinancialHealthResult {
  tier: HealthTier;
  badge: string;
  title: string;
  message: string;
  imageName: string;
  expenseRatio: number;
}

export function calculateFinancialTotals(
  totalIncome: number,
  totalExpenses: number,
  totalSavings: number,
): FinancialTotals {
  const safeIncome = Number.isFinite(totalIncome) ? Math.max(0, totalIncome) : 0;
  const safeExpenses = Number.isFinite(totalExpenses) ? Math.max(0, totalExpenses) : 0;
  const safeSavings = Number.isFinite(totalSavings) ? Math.max(0, totalSavings) : 0;

  const totalAccountBalance = safeIncome - safeExpenses;
  const availableBalance = totalAccountBalance - safeSavings;
  const savingsRate = safeIncome > 0 ? (totalAccountBalance / safeIncome) * 100 : 0;

  return {
    totalIncome: safeIncome,
    totalExpenses: safeExpenses,
    totalSavings: safeSavings,
    totalAccountBalance,
    availableBalance,
    savingsRate,
  };
}

export function evaluateFinancialHealth(totals: FinancialTotals): FinancialHealthResult {
  const { totalIncome, totalExpenses, totalAccountBalance, availableBalance, savingsRate } = totals;
  const expenseRatio =
    totalIncome > 0 ? (totalExpenses / totalIncome) * 100 : totalExpenses > 0 ? 100 : 0;

  if (totalIncome === 0 && totalExpenses === 0) {
    return {
      tier: 'neutral',
      badge: 'No Data',
      title: 'Awaiting Financial Records',
      message: 'Add income and expense records to detect your financial health status.',
      imageName: 'health-neutral.svg',
      expenseRatio: 0,
    };
  }

  if (totalAccountBalance < 0 || availableBalance < 0 || (totalIncome === 0 && totalExpenses > 0)) {
    return {
      tier: 'danger',
      badge: 'Critical / Poor',
      title: 'Need to Reduce Expenses Urgently',
      message:
        'Expenses or savings allocations exceed your income. Cut discretionary spending immediately.',
      imageName: 'health-danger.svg',
      expenseRatio,
    };
  }

  if (savingsRate < 20) {
    return {
      tier: 'warning',
      badge: 'Bad / Caution',
      title: 'Need to Reduce Expenses',
      message:
        'More than 80% of your income is being spent. Lowering monthly costs will protect your balance.',
      imageName: 'health-warning.svg',
      expenseRatio,
    };
  }

  if (savingsRate < 40) {
    return {
      tier: 'good',
      badge: 'Good',
      title: 'Good Financial Balance',
      message: 'Expenses are under control with steady room to grow your savings goals.',
      imageName: 'health-healthy.svg',
      expenseRatio,
    };
  }

  return {
    tier: 'healthy',
    badge: 'Healthy',
    title: 'Healthy Financial Status',
    message:
      'Strong surplus! Expenses are minimal compared to income, keeping your finances secure.',
    imageName: 'health-healthy.svg',
    expenseRatio,
  };
}
