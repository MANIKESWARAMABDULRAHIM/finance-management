import { BadRequestException, Injectable, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import * as bcrypt from 'bcryptjs';
import { Model } from 'mongoose';
import { ChangePasswordDto } from './dto/change-password.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { User, UserDocument } from './schemas/user.schema';

@Injectable()
export class UsersService {
  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {}

  async findByEmailWithPassword(email: string) {
    return this.userModel.findOne({ email: email.toLowerCase().trim() }).select('+passwordHash').exec();
  }

  async findById(userId: string) {
    const user = await this.userModel.findById(userId).exec();
    if (!user) {
      throw new NotFoundException('User account not found.');
    }
    return user;
  }

  async createUser(data: { name: string; email: string; passwordHash: string }) {
    const created = new this.userModel(data);
    return created.save();
  }

  async getSafeProfile(userId: string) {
    const user = await this.findById(userId);
    return {
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      currencyPreference: user.currencyPreference,
      themePreference: user.themePreference,
      createdAt: (user as unknown as { createdAt?: Date }).createdAt,
    };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto) {
    const update: Partial<User> = {};
    if (dto.name !== undefined) update.name = dto.name.trim();
    if (dto.currencyPreference !== undefined) update.currencyPreference = dto.currencyPreference.trim();
    if (dto.themePreference !== undefined) update.themePreference = dto.themePreference;

    const updated = await this.userModel
      .findByIdAndUpdate(userId, { $set: update }, { new: true, runValidators: true })
      .exec();

    if (!updated) {
      throw new NotFoundException('User account not found.');
    }

    return {
      id: updated._id.toString(),
      name: updated.name,
      email: updated.email,
      currencyPreference: updated.currencyPreference,
      themePreference: updated.themePreference,
    };
  }

  async changePassword(userId: string, dto: ChangePasswordDto) {
    if (dto.newPassword !== dto.confirmPassword) {
      throw new BadRequestException('New password and confirm password do not match.');
    }

    const user = await this.userModel.findById(userId).select('+passwordHash').exec();
    if (!user) {
      throw new NotFoundException('User account not found.');
    }

    const valid = await bcrypt.compare(dto.currentPassword, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Current password is incorrect.');
    }

    user.passwordHash = await bcrypt.hash(dto.newPassword, 12);
    await user.save();

    return { message: 'Password updated successfully.' };
  }
}
