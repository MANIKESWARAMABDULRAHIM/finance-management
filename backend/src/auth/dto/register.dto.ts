import { IsEmail, IsString, MaxLength, MinLength } from 'class-validator';

export class RegisterDto {
  @IsString()
  @MinLength(2, { message: 'Full name must be at least 2 characters.' })
  @MaxLength(80)
  name: string;

  @IsEmail({}, { message: 'Please enter a valid email address.' })
  email: string;

  @IsString()
  @MinLength(6, { message: 'Password must contain at least 6 characters.' })
  @MaxLength(128)
  password: string;

  @IsString()
  @MinLength(6)
  confirmPassword: string;
}
