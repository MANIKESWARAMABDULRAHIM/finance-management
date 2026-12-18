import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type BudgetDocument = HydratedDocument<Budget>;

@Schema({ timestamps: true })
export class Budget {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, match: /^\d{4}-\d{2}$/, index: true })
  monthKey: string;

  @Prop({ default: 'ALL', trim: true, maxlength: 60 })
  category: string;

  @Prop({ required: true, min: 1 })
  limitAmount: number;
}

export const BudgetSchema = SchemaFactory.createForClass(Budget);
BudgetSchema.index({ userId: 1, monthKey: 1, category: 1 }, { unique: true });
