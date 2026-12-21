import { describe, it, expect } from "vitest";
import { CategoryOption, TransactionRow } from "@/types";
import { computeIncomeExpenseTotals } from "./totals";

const categories: CategoryOption[] = [
  { id: "c-income", name: "Gaji", signType: "income" },
  { id: "c-expense", name: "Makanan", signType: "expense" },
  { id: "c-both", name: "Transfer", signType: "both" },
  { id: "c-legacy", name: "Lainnya" },
];

function makeRow(overrides: Partial<TransactionRow>): TransactionRow {
  return {
    id: "r1",
    date: "2026-12-18",
    item: "Nasi Goreng",
    amount: -25000,
    categoryId: "c-expense",
    accountId: null,
    labelIds: [],
    notes: "",
    ...overrides,
  };
}

describe("computeIncomeExpenseTotals", () => {
  it("sums income and expense by category signType as positive magnitudes", () => {
    const totals = computeIncomeExpenseTotals(
      [
        makeRow({ id: "1", categoryId: "c-income", amount: 5000000 }),
        makeRow({ id: "2", categoryId: "c-income", amount: 250000 }),
        makeRow({ id: "3", categoryId: "c-expense", amount: -120000 }),
        makeRow({ id: "4", categoryId: "c-expense", amount: -30000 }),
      ],
      categories,
    );

    expect(totals).toEqual({ income: 5250000, expense: 150000 });
  });

  it("keeps contra items under an expense category as expense", () => {
    const totals = computeIncomeExpenseTotals(
      [makeRow({ categoryId: "c-expense", amount: 10000 })],
      categories,
    );

    expect(totals).toEqual({ income: 0, expense: 10000 });
  });

  it("falls back to amount sign when the category has no income/expense sign", () => {
    const totals = computeIncomeExpenseTotals(
      [
        makeRow({ id: "1", categoryId: "c-both", amount: 75000 }),
        makeRow({ id: "2", categoryId: "c-both", amount: -75000 }),
        makeRow({ id: "3", categoryId: "c-legacy", amount: -1000 }),
        makeRow({ id: "4", categoryId: null, amount: 2000 }),
      ],
      categories,
    );

    expect(totals).toEqual({ income: 77000, expense: 76000 });
  });

  it("ignores empty rows and rows without an amount", () => {
    const totals = computeIncomeExpenseTotals(
      [
        makeRow({ id: "1", item: "", amount: null, categoryId: null }),
        makeRow({ id: "2", amount: null }),
        makeRow({ id: "3", amount: 0, categoryId: null }),
      ],
      categories,
    );

    expect(totals).toEqual({ income: 0, expense: 0 });
  });
});
