import { Module } from '@nestjs/common';
import { TransactionsModule } from '../transactions/transactions.module';
import { IncomesController } from './incomes.controller';

@Module({
  imports: [TransactionsModule],
  controllers: [IncomesController],
})
export class IncomesModule {}
