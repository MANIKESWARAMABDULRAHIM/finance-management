import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { QueryTransactionsDto } from '../transactions/dto/query-transactions.dto';
import { UpdateTransactionDto } from '../transactions/dto/update-transaction.dto';
import { TransactionsService } from '../transactions/transactions.service';
import { IsNumber, IsOptional, IsString, Matches, MaxLength, Min } from 'class-validator';

class CreateIncomeDto {
  @IsString()
  @MaxLength(100)
  source: string;

  @IsOptional()
  @IsString()
  @MaxLength(60)
  category?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200)
  description?: string;

  @IsNumber()
  @Min(0.01)
  amount: number;

  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  date: string;
}

@UseGuards(JwtAuthGuard)
@Controller('incomes')
export class IncomesController {
  constructor(private readonly transactionsService: TransactionsService) {}

  @Post()
  create(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateIncomeDto) {
    return this.transactionsService.create(user.userId, {
      type: 'income',
      category: dto.category?.trim() || dto.source.trim(),
      source: dto.source.trim(),
      description: dto.description?.trim() || dto.source.trim(),
      amount: dto.amount,
      date: dto.date,
    });
  }

  @Get()
  findAll(@CurrentUser() user: AuthUserPayload, @Query() query: QueryTransactionsDto) {
    return this.transactionsService.findAll(user.userId, { ...query, type: 'income' });
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateTransactionDto,
  ) {
    return this.transactionsService.update(user.userId, id, { ...dto, type: 'income' });
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.transactionsService.remove(user.userId, id);
  }
}
