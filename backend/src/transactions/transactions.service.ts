import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, SortOrder, Types } from 'mongoose';
import { CreateTransactionDto } from './dto/create-transaction.dto';
import { QueryTransactionsDto } from './dto/query-transactions.dto';
import { UpdateTransactionDto } from './dto/update-transaction.dto';
import { Transaction, TransactionDocument } from './schemas/transaction.schema';

function escapeRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class TransactionsService {
  constructor(
    @InjectModel(Transaction.name)
    private readonly transactionModel: Model<TransactionDocument>,
  ) {}

  async create(userId: string, dto: CreateTransactionDto) {
    const cleanCategory = dto.category.trim();
    const cleanSource = (dto.source || '').trim();
    const cleanDescription = (dto.description || '').trim();

    if (dto.type === 'expense' && !cleanDescription) {
      throw new BadRequestException('Description is required for expense transactions.');
    }
    if (dto.type === 'income' && !cleanSource && !cleanCategory) {
      throw new BadRequestException('Income source or category is required.');
    }

    const created = new this.transactionModel({
      userId: new Types.ObjectId(userId),
      type: dto.type,
      category: cleanCategory || cleanSource,
      source: dto.type === 'income' ? cleanSource || cleanCategory : cleanSource,
      description: cleanDescription || (dto.type === 'income' ? cleanSource || cleanCategory : ''),
      amount: Number(dto.amount),
      date: dto.date,
      monthKey: dto.date.slice(0, 7),
    });

    return created.save();
  }

  async findAll(userId: string, query: QueryTransactionsDto) {
    const filter: Record<string, unknown> = {
      userId: new Types.ObjectId(userId),
    };

    if (query.type && query.type !== 'all') {
      filter.type = query.type;
    }

    if (query.category && query.category !== 'all') {
      filter.category = new RegExp(`^${escapeRegex(query.category.trim())}$`, 'i');
    }

    if (query.month && query.month !== 'all') {
      filter.monthKey = query.month.trim();
    }

    if (query.date) {
      filter.date = query.date;
    } else if (query.fromDate || query.toDate) {
      const dateRange: Record<string, string> = {};
      if (query.fromDate) dateRange.$gte = query.fromDate;
      if (query.toDate) dateRange.$lte = query.toDate;
      filter.date = dateRange;
    }

    if (query.search && query.search.trim()) {
      const regex = new RegExp(escapeRegex(query.search.trim()), 'i');
      filter.$or = [{ category: regex }, { source: regex }, { description: regex }];
    }

    let sort: Record<string, SortOrder> = { date: -1, createdAt: -1 };
    switch (query.sortBy) {
      case 'date-asc':
        sort = { date: 1, createdAt: 1 };
        break;
      case 'amount-desc':
        sort = { amount: -1, date: -1 };
        break;
      case 'amount-asc':
        sort = { amount: 1, date: -1 };
        break;
      case 'category-asc':
        sort = { category: 1, date: -1 };
        break;
      default:
        sort = { date: -1, createdAt: -1 };
        break;
    }

    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const [items, totalItems] = await Promise.all([
      this.transactionModel.find(filter).sort(sort).skip(skip).limit(limit).lean().exec(),
      this.transactionModel.countDocuments(filter).exec(),
    ]);

    return {
      items,
      pagination: {
        currentPage: page,
        pageSize: limit,
        totalItems,
        totalPages: Math.max(1, Math.ceil(totalItems / limit)),
      },
    };
  }

  async findOne(userId: string, id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid transaction ID.');
    }
    const found = await this.transactionModel
      .findOne({ _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) })
      .lean()
      .exec();

    if (!found) {
      throw new NotFoundException('Transaction not found.');
    }
    return found;
  }

  async update(userId: string, id: string, dto: UpdateTransactionDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid transaction ID.');
    }

    const update: Record<string, unknown> = {};
    if (dto.type !== undefined) update.type = dto.type;
    if (dto.category !== undefined) update.category = dto.category.trim();
    if (dto.source !== undefined) update.source = dto.source.trim();
    if (dto.description !== undefined) update.description = dto.description.trim();
    if (dto.amount !== undefined) update.amount = Number(dto.amount);
    if (dto.date !== undefined) {
      update.date = dto.date;
      update.monthKey = dto.date.slice(0, 7);
    }

    const updated = await this.transactionModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
        { $set: update },
        { new: true, runValidators: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('Transaction not found.');
    }
    return updated;
  }

  async remove(userId: string, id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid transaction ID.');
    }
    const deleted = await this.transactionModel
      .findOneAndDelete({
        _id: new Types.ObjectId(id),
        userId: new Types.ObjectId(userId),
      })
      .exec();

    if (!deleted) {
      throw new NotFoundException('Transaction not found.');
    }
    return { deleted: true, id };
  }

  async deleteAllForUser(userId: string) {
    const res = await this.transactionModel
      .deleteMany({ userId: new Types.ObjectId(userId) })
      .exec();
    return res.deletedCount || 0;
  }
}
