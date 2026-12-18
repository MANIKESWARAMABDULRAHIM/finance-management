import { Module } from '@nestjs/common';
import { TransactionsModule } from '../transactions/transactions.module';
import { ExpensesController } from './expenses.controller';

@Module({
  imports: [TransactionsModule],
  controllers: [ExpensesController],
})
export class ExpensesModule {}
