import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true })
export class User {
  @Prop({ required: true, trim: true, minlength: 2, maxlength: 80 })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true, select: false })
  passwordHash: string;

  @Prop({ default: 'INR' })
  currencyPreference: string;

  @Prop({ enum: ['light', 'dark'], default: 'light' })
  themePreference: 'light' | 'dark';
}

export const UserSchema = SchemaFactory.createForClass(User);
