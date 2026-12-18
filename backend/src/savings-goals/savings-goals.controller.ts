import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsNumber, Min } from 'class-validator';
import { AuthUserPayload, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CreateGoalDto } from './dto/create-goal.dto';
import { UpdateGoalDto } from './dto/update-goal.dto';
import { SavingsGoalsService } from './savings-goals.service';

class ContributeDto {
  @IsNumber()
  @Min(1, { message: 'Contribution must be at least ₹1.' })
  amount: number;
}

@UseGuards(JwtAuthGuard)
@Controller('goals')
export class SavingsGoalsController {
  constructor(private readonly goalsService: SavingsGoalsService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUserPayload) {
    return this.goalsService.findAll(user.userId);
  }

  @Post()
  create(@CurrentUser() user: AuthUserPayload, @Body() dto: CreateGoalDto) {
    return this.goalsService.create(user.userId, dto);
  }

  @Patch(':id')
  update(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: UpdateGoalDto,
  ) {
    return this.goalsService.update(user.userId, id, dto);
  }

  @Post(':id/contribute')
  contribute(
    @CurrentUser() user: AuthUserPayload,
    @Param('id') id: string,
    @Body() dto: ContributeDto,
  ) {
    return this.goalsService.contribute(user.userId, id, dto.amount);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUserPayload, @Param('id') id: string) {
    return this.goalsService.remove(user.userId, id);
  }
}
