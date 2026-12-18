import { IsNumber, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateGoalDto {
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  @IsNumber()
  @Min(1, { message: 'Target amount must be at least ₹1.' })
  targetAmount: number;

  @IsOptional()
  @IsNumber()
  @Min(0, { message: 'Initial saved amount cannot be negative.' })
  currentAmount?: number;
}
