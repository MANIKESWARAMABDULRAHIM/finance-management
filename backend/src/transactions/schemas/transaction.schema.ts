import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type TransactionDocument = HydratedDocument<Transaction>;

@Schema({ timestamps: true })
export class Transaction {
  @Prop({ type: Types.ObjectId, ref: 'User', required: true, index: true })
  userId: Types.ObjectId;

  @Prop({ required: true, enum: ['income', 'expense'], index: true })
  type: 'income' | 'expense';

  @Prop({ required: true, trim: true, maxlength: 60 })
  category: string;

  @Prop({ trim: true, maxlength: 100, default: '' })
  source: string;

  @Prop({ trim: true, maxlength: 200, default: '' })
  description: string;

  @Prop({ required: true, min: 0.01 })
  amount: number;

  @Prop({ required: true, match: /^\d{4}-\d{2}-\d{2}$/, index: true })
  date: string;

  @Prop({ required: true, match: /^\d{4}-\d{2}$/, index: true })
  monthKey: string;
}

export const TransactionSchema = SchemaFactory.createForClass(Transaction);
TransactionSchema.index({ userId: 1, date: -1 });
TransactionSchema.index({ userId: 1, type: 1, monthKey: 1 });
