import { IsNumber, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

export class UpsertBudgetDto {
  @Matches(/^\d{4}-\d{2}$/, { message: 'monthKey must be in YYYY-MM format.' })
  monthKey: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsNumber()
  @Min(1, { message: 'Monthly limit must be at least ₹1.' })
  limitAmount: number;
}
