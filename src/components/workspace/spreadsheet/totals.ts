import type { CategoryOption, TransactionRow } from "@/types";
import { getRowFlow } from "./flow-filter";

export interface IncomeExpenseTotals {
  income: number;
  expense: number;
}

/**
 * Sum income and expense from the rows currently shown in the spreadsheet.
 * A row's direction comes from getRowFlow (category signType first, amount sign
 * as fallback). Totals are positive magnitudes regardless of the stored sign,
 * and rows without a determinable flow (e.g. empty ghost rows) are ignored.
 */
export function computeIncomeExpenseTotals(
  rows: TransactionRow[],
  categories: CategoryOption[],
): IncomeExpenseTotals {
  let income = 0;
  let expense = 0;

  for (const row of rows) {
    if (row.amount === null || row.amount === undefined || !Number.isFinite(row.amount)) {
      continue;
    }

    const flow = getRowFlow(row, categories);
    if (flow === "income") {
      income += Math.abs(row.amount);
    } else if (flow === "expense") {
      expense += Math.abs(row.amount);
    }
  }

  return { income, expense };
}

export function formatTotalAmount(amount: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(amount);
}
