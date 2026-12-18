import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { IsNumber, Min } from 'class-validator';
import { AuthUserPayload, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { BudgetsService, BudgetWithSpending } from './budgets.service';
import { UpsertBudgetDto } from './dto/upsert-budget.dto';

class PatchBudgetDto {
  @IsNumber()
  @Min(1)
  limitAmount: number;
}

@UseGuards(JwtAuthGuard)
@Controller('budgets')
export class BudgetsController {
  constructor(private readonly budgetsService: BudgetsService) {}

  @Get()
  findAll(
    @CurrentUser() user: AuthUserPayload,
    @Query('monthKey') monthKey?: string,
  ): Promise<BudgetWithSpending[]> {
    return this.budgetsService.findAllWithSpending(user.userId, monthKey);
  }

  @Post()
  upsert(@CurrentUser() user: AuthUserPayload, @Body() dto: UpsertBudgetDto) {
    return this.budgetsService.upsert(user.userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: PatchBudgetDto,
  ) {
    return this.budgetsService.update(user.userId, id, dto.limitAmount);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.budgetsService.remove(user.userId, id);
  }
}
