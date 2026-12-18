import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SavingsGoalDocument = HydratedDocument<SavingsGoal>;

@Schema({ timestamps: true })
export class SavingsGoal {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, trim: true, minlength: 1, maxlength: 80 })
  name: string;

  @Prop({ required: true, min: 1 })
  targetAmount: number;

  @Prop({ required: true, default: 0, min: 0 })
  currentAmount: number;
}

export const SavingsGoalSchema = SchemaFactory.createForClass(SavingsGoal);
SavingsGoalSchema.index({ userId: 1, createdAt: -1 });
