import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Transaction, TransactionDocument } from '../transactions/schemas/transaction.schema';
import { UpsertBudgetDto } from './dto/upsert-budget.dto';
import { Budget, BudgetDocument } from './schemas/budget.schema';

export interface BudgetWithSpending {
  _id: Types.ObjectId;
  userId: Types.ObjectId;
  monthKey: string;
  category: string;
  limitAmount: number;
  spent: number;
  remaining: number;
  rawPercent: number;
  clampedPercent: number;
  status: 'healthy' | 'warning' | 'exceeded';
}

@Injectable()
export class BudgetsService {
  constructor(
    @InjectModel(Budget.name) private readonly budgetModel: Model<BudgetDocument>,
    @InjectModel(Transaction.name) private readonly transactionModel: Model<TransactionDocument>,
  ) {}

  async findAllWithSpending(userId: string, monthKey?: string): Promise<BudgetWithSpending[]> {
    const uid = new Types.ObjectId(userId);
    const budgetFilter: Record<string, unknown> = { userId: uid };
    if (monthKey && /^\d{4}-\d{2}$/.test(monthKey)) {
      budgetFilter.monthKey = monthKey;
    }

    const budgets = await this.budgetModel
      .find(budgetFilter)
      .sort({ monthKey: -1, category: 1 })
      .lean()
      .exec();

    const txMatch: Record<string, unknown> = { userId: uid, type: 'expense' };
    if (monthKey && /^\d{4}-\d{2}$/.test(monthKey)) {
      txMatch.monthKey = monthKey;
    }

    const spendingAgg = await this.transactionModel
      .aggregate([
        { $match: txMatch },
        {
          $group: {
            _id: { monthKey: '$monthKey', category: '$category' },
            total: { $sum: '$amount' },
          },
        },
      ])
      .exec();

    const monthTotals = new Map<string, number>();
    const categoryTotals = new Map<string, number>();

    spendingAgg.forEach((row) => {
      const mKey = row._id.monthKey;
      const cat = String(row._id.category || '').toLowerCase();
      monthTotals.set(mKey, (monthTotals.get(mKey) || 0) + row.total);
      categoryTotals.set(`${mKey}::${cat}`, row.total);
    });

    return budgets.map((b) => {
      const isOverall = !b.category || b.category === 'ALL';
      const spent = isOverall
        ? monthTotals.get(b.monthKey) || 0
        : categoryTotals.get(`${b.monthKey}::${b.category.toLowerCase()}`) || 0;
      const remaining = b.limitAmount - spent;
      const rawPercent = b.limitAmount > 0 ? (spent / b.limitAmount) * 100 : 0;
      const clampedPercent = Math.min(100, Math.max(0, rawPercent));
      const status: 'healthy' | 'warning' | 'exceeded' =
        rawPercent > 100 ? 'exceeded' : rawPercent >= 80 ? 'warning' : 'healthy';

      return {
        _id: b._id,
        userId: b.userId,
        monthKey: b.monthKey,
        category: b.category,
        limitAmount: b.limitAmount,
        spent,
        remaining,
        rawPercent,
        clampedPercent,
        status,
      };
    });
  }

  async upsert(userId: string, dto: UpsertBudgetDto) {
    const uid = new Types.ObjectId(userId);
    const category = dto.category?.trim() || 'ALL';

    return this.budgetModel
      .findOneAndUpdate(
        { userId: uid, monthKey: dto.monthKey, category },
        { $set: { limitAmount: Number(dto.limitAmount) } },
        { upsert: true, new: true, runValidators: true },
      )
      .exec();
  }

  async update(userId: string, id: string, limitAmount: number) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid budget ID.');
    }
    if (!Number.isFinite(limitAmount) || limitAmount < 1) {
      throw new BadRequestException('Limit amount must be at least ₹1.');
    }

    const updated = await this.budgetModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
        { $set: { limitAmount: Number(limitAmount) } },
        { new: true, runValidators: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('Budget not found.');
    }
    return updated;
  }

  async remove(userId: string, id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid budget ID.');
    }
    const deleted = await this.budgetModel
      .findOneAndDelete({ _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) })
      .exec();

    if (!deleted) {
      throw new NotFoundException('Budget not found.');
    }
    return { deleted: true, id };
  }

  async deleteAllForUser(userId: string) {
    const res = await this.budgetModel.deleteMany({ userId: new Types.ObjectId(userId) }).exec();
    return res.deletedCount || 0;
  }
}
