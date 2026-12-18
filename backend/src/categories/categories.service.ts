import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateCategoryDto } from './dto/create-category.dto';
import { UpdateCategoryDto } from './dto/update-category.dto';
import { Category, CategoryDocument } from './schemas/category.schema';

const DEFAULT_INCOME_CATEGORIES = [
  { name: 'Salary', icon: 'Briefcase', color: '#10b981' },
  { name: 'Freelance', icon: 'Laptop', color: '#059669' },
  { name: 'Business', icon: 'Building2', color: '#0ea5e9' },
  { name: 'Investments', icon: 'TrendingUp', color: '#6366f1' },
  { name: 'Rental Income', icon: 'Home', color: '#14b8a6' },
  { name: 'Bonus & Gifts', icon: 'Gift', color: '#8b5cf6' },
  { name: 'Other Income', icon: 'PlusCircle', color: '#2563eb' },
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: 'Housing & Rent', icon: 'Home', color: '#2563eb' },
  { name: 'Groceries', icon: 'ShoppingBasket', color: '#10b981' },
  { name: 'Food & Dining', icon: 'Utensils', color: '#f59e0b' },
  { name: 'Electricity & Water', icon: 'Zap', color: '#eab308' },
  { name: 'Internet & Mobile', icon: 'Wifi', color: '#0ea5e9' },
  { name: 'Fuel & Petrol', icon: 'Fuel', color: '#f97316' },
  { name: 'Public Transport & Metro', icon: 'Train', color: '#06b6d4' },
  { name: 'Cab & Auto', icon: 'Car', color: '#3b82f6' },
  { name: 'Healthcare & Pharmacy', icon: 'HeartPulse', color: '#ef4444' },
  { name: 'Insurance Premiums', icon: 'ShieldCheck', color: '#6366f1' },
  { name: 'Loan EMI', icon: 'Landmark', color: '#e11d48' },
  { name: 'Credit Card Bill', icon: 'CreditCard', color: '#be123c' },
  { name: 'Education & Courses', icon: 'GraduationCap', color: '#8b5cf6' },
  { name: 'Shopping & Clothing', icon: 'ShoppingBag', color: '#ec4899' },
  { name: 'Electronics & Gadgets', icon: 'Smartphone', color: '#4f46e5' },
  { name: 'Entertainment & Movies', icon: 'Film', color: '#a855f7' },
  { name: 'Subscriptions & OTT', icon: 'Tv', color: '#7c3aed' },
  { name: 'Fitness & Gym', icon: 'Dumbbell', color: '#14b8a6' },
  { name: 'Personal Care & Salon', icon: 'Sparkles', color: '#f472b6' },
  { name: 'Travel & Vacations', icon: 'Plane', color: '#0284c7' },
  { name: 'Family & Gifts', icon: 'Gift', color: '#fb7185' },
  { name: 'Home Maintenance', icon: 'Wrench', color: '#64748b' },
  { name: 'Taxes & Fees', icon: 'Receipt', color: '#dc2626' },
  { name: 'Charity & Donations', icon: 'HeartHandshake', color: '#16a34a' },
  { name: 'Pet Care', icon: 'PawPrint', color: '#d97706' },
  { name: 'Investments & SIP', icon: 'LineChart', color: '#1d4ed8' },
  { name: 'Miscellaneous', icon: 'Tag', color: '#475569' },
];

@Injectable()
export class CategoriesService {
  constructor(
    @InjectModel(Category.name) private readonly categoryModel: Model<CategoryDocument>,
  ) {}

  async seedDefaultsForUser(userId: string) {
    const objectId = new Types.ObjectId(userId);
    const existingCount = await this.categoryModel.countDocuments({ userId: objectId }).exec();
    if (existingCount > 0) {
      return;
    }

    const docs = [
      ...DEFAULT_INCOME_CATEGORIES.map((c) => ({
        userId: objectId,
        name: c.name,
        type: 'income' as const,
        icon: c.icon,
        color: c.color,
        isDefault: true,
      })),
      ...DEFAULT_EXPENSE_CATEGORIES.map((c) => ({
        userId: objectId,
        name: c.name,
        type: 'expense' as const,
        icon: c.icon,
        color: c.color,
        isDefault: true,
      })),
    ];

    try {
      await this.categoryModel.insertMany(docs, { ordered: false });
    } catch {
      // Safe fallback if concurrent seed occurs
    }
  }

  async findAllForUser(userId: string, type?: 'income' | 'expense') {
    await this.seedDefaultsForUser(userId);
    const filter: Record<string, unknown> = { userId: new Types.ObjectId(userId) };
    if (type === 'income' || type === 'expense') {
      filter.type = type;
    }
    return this.categoryModel.find(filter).sort({ type: 1, name: 1 }).lean().exec();
  }

  async create(userId: string, dto: CreateCategoryDto) {
    const created = new this.categoryModel({
      userId: new Types.ObjectId(userId),
      name: dto.name.trim(),
      type: dto.type,
      icon: dto.icon || 'Tag',
      color: dto.color || '#2563eb',
      isDefault: false,
    });
    return created.save();
  }

  async update(userId: string, categoryId: string, dto: UpdateCategoryDto) {
    const update: Record<string, unknown> = {};
    if (dto.name !== undefined) update.name = dto.name.trim();
    if (dto.type !== undefined) update.type = dto.type;
    if (dto.icon !== undefined) update.icon = dto.icon.trim();
    if (dto.color !== undefined) update.color = dto.color.trim();

    const updated = await this.categoryModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(categoryId), userId: new Types.ObjectId(userId) },
        { $set: update },
        { new: true, runValidators: true },
      )
      .exec();

    if (!updated) {
      throw new NotFoundException('Category not found.');
    }
    return updated;
  }

  async remove(userId: string, categoryId: string) {
    const deleted = await this.categoryModel
      .findOneAndDelete({
        _id: new Types.ObjectId(categoryId),
        userId: new Types.ObjectId(userId),
      })
      .exec();

    if (!deleted) {
      throw new NotFoundException('Category not found.');
    }
    return { deleted: true, id: categoryId };
  }
}
