const test = require('node:test');
const assert = require('node:assert/strict');
const {
  calculateFinancialTotals,
  evaluateFinancialHealth,
} = require('../dist/common/finance-math.util');

test('calculateFinancialTotals computes account balance and available balance without double counting savings', () => {
  const result = calculateFinancialTotals(100000, 30000, 20000);
  assert.equal(result.totalIncome, 100000);
  assert.equal(result.totalExpenses, 30000);
  assert.equal(result.totalSavings, 20000);
  assert.equal(result.totalAccountBalance, 70000);
  assert.equal(result.availableBalance, 50000);
  assert.equal(result.availableBalance + result.totalSavings, result.totalAccountBalance);
  assert.equal(result.savingsRate, 70);
});

test('evaluateFinancialHealth classifies all 5 tiers accurately', () => {
  const empty = evaluateFinancialHealth(calculateFinancialTotals(0, 0, 0));
  assert.equal(empty.tier, 'neutral');
  assert.equal(empty.imageName, 'health-neutral.svg');

  const healthy = evaluateFinancialHealth(calculateFinancialTotals(100000, 30000, 20000));
  assert.equal(healthy.tier, 'healthy');
  assert.equal(healthy.imageName, 'health-healthy.svg');

  const good = evaluateFinancialHealth(calculateFinancialTotals(100000, 70000, 10000));
  assert.equal(good.tier, 'good');
  assert.equal(good.imageName, 'health-healthy.svg');

  const caution = evaluateFinancialHealth(calculateFinancialTotals(100000, 85000, 5000));
  assert.equal(caution.tier, 'warning');
  assert.equal(caution.imageName, 'health-warning.svg');

  const critical = evaluateFinancialHealth(calculateFinancialTotals(50000, 60000, 0));
  assert.equal(critical.tier, 'danger');
  assert.equal(critical.imageName, 'health-danger.svg');

  const overAllocated = evaluateFinancialHealth(calculateFinancialTotals(50000, 30000, 25000));
  assert.equal(overAllocated.tier, 'danger');
  assert.equal(overAllocated.availableBalance, undefined);
});
