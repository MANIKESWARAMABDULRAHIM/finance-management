import { BadRequestException, ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { CategoriesService } from '../categories/categories.service';
import { UsersService } from '../users/users.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly usersService: UsersService,
    private readonly categoriesService: CategoriesService,
    private readonly jwtService: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    if (dto.password !== dto.confirmPassword) {
      throw new BadRequestException('Passwords do not match. Please confirm your password.');
    }

    const normalizedEmail = dto.email.trim().toLowerCase();
    const existing = await this.usersService.findByEmailWithPassword(normalizedEmail);
    if (existing) {
      throw new ConflictException('An account with this email is already registered.');
    }

    const passwordHash = await bcrypt.hash(dto.password, 12);
    const created = await this.usersService.createUser({
      name: dto.name.trim(),
      email: normalizedEmail,
      passwordHash,
    });

    await this.categoriesService.seedDefaultsForUser(created._id.toString());

    return {
      message: 'Registration successful. Please sign in to continue.',
      user: {
        id: created._id.toString(),
        name: created.name,
        email: created.email,
      },
    };
  }

  async login(dto: LoginDto) {
    const normalizedEmail = dto.email.trim().toLowerCase();
    const user = await this.usersService.findByEmailWithPassword(normalizedEmail);
    if (!user) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const passwordValid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!passwordValid) {
      throw new UnauthorizedException('Invalid email or password.');
    }

    const payload = {
      sub: user._id.toString(),
      email: user.email,
      name: user.name,
    };

    const accessToken = await this.jwtService.signAsync(payload);

    return {
      accessToken,
      user: {
        id: user._id.toString(),
        name: user.name,
        email: user.email,
        currencyPreference: user.currencyPreference,
        themePreference: user.themePreference,
      },
    };
  }
}
