import { IsIn, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class UpdateProfileDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(10)
  currencyPreference?: string;

  @IsOptional()
  @IsIn(['light', 'dark'])
  themePreference?: 'light' | 'dark';
}
