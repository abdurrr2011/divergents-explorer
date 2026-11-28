import {exchangeRates} from './fit-rates.mjs';

export const budgetLevels = [5000, 15000, 30000, 60000];
export const fitCurrencies = Intl.supportedValuesOf('currency');
export const exchangeSource = 'https://api.frankfurter.dev/v2/rates?base=USD';

export function convertBudget(amount, from, to) {
  if (from === to) return amount;
  const base = exchangeRates[from]?.rate;
  const target = exchangeRates[to]?.rate;
  return base && target ? (amount / base) * target : null;
}

export function budgetPreset(level, currency) {
  const amount = convertBudget(level, 'USD', currency);
  return amount === null ? null : Math.round(amount);
}

export function changeBudgetCurrency(answers, currency) {
  const previous = answers.currency;
  answers.currency = currency;
  if (answers.budget === '') return;
  const converted = answers.budgetChoice === 'custom'
    ? convertBudget(Number(answers.budget), previous, currency)
    : budgetPreset(Number(answers.budgetChoice), currency);
  if (converted === null) {
    answers.budget = '';
    answers.budgetChoice = 'custom';
    return;
  }
  answers.budget = String(Math.round(converted));
}

export const rateDate = currency => exchangeRates[currency]?.date;
