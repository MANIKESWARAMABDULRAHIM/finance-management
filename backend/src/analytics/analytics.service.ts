import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { BudgetsService, BudgetWithSpending } from '../budgets/budgets.service';
import {
  calculateFinancialTotals,
  evaluateFinancialHealth,
  FinancialHealthResult,
  FinancialTotals,
} from '../common/finance-math.util';
import { SavingsGoal, SavingsGoalDocument } from '../savings-goals/schemas/savings-goal.schema';
import { SavingsGoalsService } from '../savings-goals/savings-goals.service';
import { Transaction, TransactionDocument } from '../transactions/schemas/transaction.schema';

const CATEGORY_PALETTE = [
  '#2563eb',
  '#6366f1',
  '#0ea5e9',
  '#10b981',
  '#f59e0b',
  '#ec4899',
  '#8b5cf6',
  '#14b8a6',
];

function formatMonthLabel(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number);
  if (!year || !month) return monthKey;
  return new Date(year, month - 1, 1).toLocaleDateString('en-IN', {
    month: 'short',
    year: 'numeric',
  });
}

export interface AnalyticsResponse {
  summary: FinancialTotals;
  financialHealth: FinancialHealthResult;
  monthlyTrends: Array<{
    monthKey: string;
    label: string;
    income: number;
    expenses: number;
    savings: number;
  }>;
  categoryBreakdown: Array<{
    category: string;
    amount: number;
    percentage: number;
    color: string;
  }>;
  budgets: BudgetWithSpending[];
  savingsGoals: unknown[];
}

@Injectable()
export class AnalyticsService {
  constructor(
    @InjectModel(Transaction.name)
    private readonly transactionModel: Model<TransactionDocument>,
    @InjectModel(SavingsGoal.name)
    private readonly goalModel: Model<SavingsGoalDocument>,
    private readonly budgetsService: BudgetsService,
    private readonly goalsService: SavingsGoalsService,
  ) {}

  async getAnalytics(
    userId: string,
    filters: { fromDate?: string; toDate?: string; month?: string } = {},
  ): Promise<AnalyticsResponse> {
    const uid = new Types.ObjectId(userId);
    const txMatch: Record<string, unknown> = { userId: uid };

    if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
      txMatch.monthKey = filters.month;
    } else if (filters.fromDate || filters.toDate) {
      const range: Record<string, string> = {};
      if (filters.fromDate) range.$gte = filters.fromDate;
      if (filters.toDate) range.$lte = filters.toDate;
      txMatch.date = range;
    }

    const [monthlyAgg, categoryAgg, goalsAgg, budgets, savingsGoals] = await Promise.all([
      this.transactionModel
        .aggregate([
          { $match: txMatch },
          {
            $group: {
              _id: { monthKey: '$monthKey', type: '$type' },
              total: { $sum: '$amount' },
            },
          },
          { $sort: { '_id.monthKey': 1 } },
        ])
        .exec(),
      this.transactionModel
        .aggregate([
          { $match: { ...txMatch, type: 'expense' } },
          {
            $group: {
              _id: '$category',
              amount: { $sum: '$amount' },
            },
          },
          { $sort: { amount: -1 } },
        ])
        .exec(),
      this.goalModel
        .aggregate([
          { $match: { userId: uid } },
          { $group: { _id: null, totalSavings: { $sum: '$currentAmount' } } },
        ])
        .exec(),
      this.budgetsService.findAllWithSpending(userId, filters.month),
      this.goalsService.findAll(userId),
    ]);

    const monthMap = new Map<
      string,
      { monthKey: string; label: string; income: number; expenses: number; savings: number }
    >();

    let totalIncome = 0;
    let totalExpenses = 0;

    monthlyAgg.forEach((row) => {
      const mKey = row._id.monthKey;
      if (!monthMap.has(mKey)) {
        monthMap.set(mKey, {
          monthKey: mKey,
          label: formatMonthLabel(mKey),
          income: 0,
          expenses: 0,
          savings: 0,
        });
      }
      const entry = monthMap.get(mKey)!;
      if (row._id.type === 'income') {
        entry.income += row.total;
        totalIncome += row.total;
      } else if (row._id.type === 'expense') {
        entry.expenses += row.total;
        totalExpenses += row.total;
      }
    });

    const monthlyTrends = Array.from(monthMap.values())
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .map((entry) => ({
        ...entry,
        savings: entry.income - entry.expenses,
      }));

    const grandExpenseTotal = categoryAgg.reduce((sum, item) => sum + item.amount, 0);
    const categoryBreakdown = categoryAgg.map((item, idx) => ({
      category: item._id || 'Uncategorized',
      amount: item.amount,
      percentage: grandExpenseTotal > 0 ? (item.amount / grandExpenseTotal) * 100 : 0,
      color: CATEGORY_PALETTE[idx % CATEGORY_PALETTE.length],
    }));

    const totalSavings = goalsAgg[0]?.totalSavings || 0;
    const summary = calculateFinancialTotals(totalIncome, totalExpenses, totalSavings);
    const financialHealth = evaluateFinancialHealth(summary);

    return {
      summary,
      financialHealth,
      monthlyTrends,
      categoryBreakdown,
      budgets,
      savingsGoals,
    };
  }
}
