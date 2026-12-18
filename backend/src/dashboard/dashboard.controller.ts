import { Controller, Delete, Get, UseGuards } from '@nestjs/common';
import { AuthUserPayload, CurrentUser } from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { DashboardService } from './dashboard.service';

@UseGuards(JwtAuthGuard)
@Controller('dashboard')
export class DashboardController {
  constructor(private readonly dashboardService: DashboardService) {}

  @Get('summary')
  getSummary(@CurrentUser() user: AuthUserPayload) {
    return this.dashboardService.getSummary(user.userId);
  }

  @Delete('clear-all')
  clearAll(@CurrentUser() user: AuthUserPayload) {
    return this.dashboardService.clearAllUserData(user.userId);
  }
}
