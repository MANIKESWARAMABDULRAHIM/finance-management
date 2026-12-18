import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { CreateGoalDto } from './dto/create-goal.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { SavingsGoal, SavingsGoalDocument } from './schemas/savings-goal.schema';

@Injectable()
export class SavingsGoalsService {
  constructor(
    @InjectModel(SavingsGoal.name)
    private readonly goalModel: Model<SavingsGoalDocument>,
  ) {}

  private formatGoal(goal: {
    _id: Types.ObjectId;
    name: string;
    targetAmount: number;
    currentAmount: number;
  }) {
    const target = Math.max(0, Number(goal.targetAmount) || 0);
    const current = Math.max(0, Number(goal.currentAmount) || 0);
    const remaining = Math.max(0, target - current);
    const rawPercent = target > 0 ? (current / target) * 100 : 0;
    const clampedPercent = Math.min(100, Math.max(0, rawPercent));
    return {
      ...goal,
      remaining,
      rawPercent,
      clampedPercent,
      completed: target > 0 && current >= target,
    };
  }

  async findAll(userId: string) {
    const goals = await this.goalModel
      .find({ userId: new Types.ObjectId(userId) })
      .sort({ createdAt: -1 })
      .lean()
      .exec();

    return goals.map((g) => this.formatGoal(g));
  }

  async create(userId: string, dto: CreateGoalDto) {
    const created = await new this.goalModel({
      userId: new Types.ObjectId(userId),
      name: dto.name.trim(),
      targetAmount: Number(dto.targetAmount),
      currentAmount: Number(dto.currentAmount || 0),
    }).save();

    return this.formatGoal(created.toObject());
  }

  async update(userId: string, id: string, dto: UpdateGoalDto) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid savings goal ID.');
    }

    const update: Record<string, unknown> = {};
    if (dto.name !== undefined) update.name = dto.name.trim();
    if (dto.targetAmount !== undefined) update.targetAmount = Number(dto.targetAmount);
    if (dto.currentAmount !== undefined) update.currentAmount = Number(dto.currentAmount);

    const updated = await this.goalModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
        { $set: update },
        { new: true, runValidators: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException('Savings goal not found.');
    }
    return this.formatGoal(updated);
  }

  async contribute(userId: string, id: string, amount: number) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid savings goal ID.');
    }
    if (!Number.isFinite(amount) || amount <= 0) {
      throw new BadRequestException('Contribution amount must be greater than zero.');
    }

    const updated = await this.goalModel
      .findOneAndUpdate(
        { _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) },
        { $inc: { currentAmount: Number(amount) } },
        { new: true, runValidators: true },
      )
      .lean()
      .exec();

    if (!updated) {
      throw new NotFoundException('Savings goal not found.');
    }
    return this.formatGoal(updated);
  }

  async remove(userId: string, id: string) {
    if (!Types.ObjectId.isValid(id)) {
      throw new BadRequestException('Invalid savings goal ID.');
    }
    const deleted = await this.goalModel
      .findOneAndDelete({ _id: new Types.ObjectId(id), userId: new Types.ObjectId(userId) })
      .exec();

    if (!deleted) {
      throw new NotFoundException('Savings goal not found.');
    }
    return { deleted: true, id };
  }

  async deleteAllForUser(userId: string) {
    const res = await this.goalModel.deleteMany({ userId: new Types.ObjectId(userId) }).exec();
    return res.deletedCount || 0;
  }
}
