import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { BudgetsService } from '../budgets/budgets.service';
import { calculateFinancialTotals, evaluateFinancialHealth } from '../common/finance-math.util';
import { SavingsGoal, SavingsGoalDocument } from '../savings-goals/schemas/savings-goal.schema';
import { SavingsGoalsService } from '../savings-goals/savings-goals.service';
import { Transaction, TransactionDocument } from '../transactions/schemas/transaction.schema';
import { TransactionsService } from '../transactions/transactions.service';

@Injectable()
export class DashboardService {
  constructor(
    @InjectModel(Transaction.name)
    private readonly transactionModel: Model<TransactionDocument>,
    @InjectModel(SavingsGoal.name)
    private readonly goalModel: Model<SavingsGoalDocument>,
    private readonly transactionsService: TransactionsService,
    private readonly budgetsService: BudgetsService,
    private readonly goalsService: SavingsGoalsService,
  ) {}

  async getSummary(userId: string) {
    const uid = new Types.ObjectId(userId);

    const [txAgg, goalsAgg, recentTransactions] = await Promise.all([
      this.transactionModel
        .aggregate([
          { $match: { userId: uid } },
          {
            $group: {
              _id: '$type',
              total: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
        ])
        .exec(),
      this.goalModel
        .aggregate([
          { $match: { userId: uid } },
          {
            $group: {
              _id: null,
              totalSavings: { $sum: '$currentAmount' },
              goalCount: { $sum: 1 },
            },
          },
        ])
        .exec(),
      this.transactionModel
        .find({ userId: uid })
        .sort({ date: -1, createdAt: -1 })
        .limit(5)
        .lean()
        .exec(),
    ]);

    let totalIncome = 0;
    let totalExpenses = 0;
    let incomeCount = 0;
    let expenseCount = 0;

    txAgg.forEach((row) => {
      if (row._id === 'income') {
        totalIncome = row.total || 0;
        incomeCount = row.count || 0;
      } else if (row._id === 'expense') {
        totalExpenses = row.total || 0;
        expenseCount = row.count || 0;
      }
    });

    const totalSavings = goalsAgg[0]?.totalSavings || 0;
    const totals = calculateFinancialTotals(totalIncome, totalExpenses, totalSavings);
    const financialHealth = evaluateFinancialHealth(totals);

    return {
      ...totals,
      incomeCount,
      expenseCount,
      recentTransactions,
      financialHealth,
    };
  }

  async clearAllUserData(userId: string) {
    const [deletedTransactions, deletedBudgets, deletedGoals] = await Promise.all([
      this.transactionsService.deleteAllForUser(userId),
      this.budgetsService.deleteAllForUser(userId),
      this.goalsService.deleteAllForUser(userId),
    ]);

    return {
      cleared: true,
      deletedTransactions,
      deletedBudgets,
      deletedGoals,
    };
  }
}
