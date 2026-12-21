import { describe, it, expect } from "vitest";
import { CategoryOption, TransactionRow } from "@/types";
import { getRowFlow, matchesFlowFilter } from "./flow-filter";

const categories: CategoryOption[] = [
  { id: "c-income", name: "Gaji", signType: "income" },
  { id: "c-expense", name: "Makanan", signType: "expense" },
  { id: "c-both", name: "Transfer", signType: "both" },
  { id: "c-legacy", name: "Lainnya" }, // no signType → fallback to amount sign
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

describe("getRowFlow", () => {
  it("uses the category signType as the source of truth", () => {
    expect(getRowFlow(makeRow({ categoryId: "c-income", amount: 5000000 }), categories)).toBe("income");
    expect(getRowFlow(makeRow({ categoryId: "c-expense", amount: -25000 }), categories)).toBe("expense");
  });

  it("keeps a contra item (positive amount under an expense category) as expense", () => {
    expect(getRowFlow(makeRow({ categoryId: "c-expense", amount: 10000 }), categories)).toBe("expense");
  });

  it("falls back to the amount sign when the category has no signType", () => {
    expect(getRowFlow(makeRow({ categoryId: "c-both", amount: 75000 }), categories)).toBe("income");
    expect(getRowFlow(makeRow({ categoryId: "c-both", amount: -75000 }), categories)).toBe("expense");
    expect(getRowFlow(makeRow({ categoryId: "c-legacy", amount: -1000 }), categories)).toBe("expense");
  });

  it("returns null when the flow cannot be determined", () => {
    expect(getRowFlow(makeRow({ categoryId: null, amount: null }), categories)).toBeNull();
    expect(getRowFlow(makeRow({ categoryId: null, amount: 0 }), categories)).toBeNull();
  });
});

describe("matchesFlowFilter", () => {
  it("shows every row under the all filter", () => {
    const row = makeRow({});
    expect(matchesFlowFilter(row, "all", categories)).toBe(true);
  });

  it("only shows rows matching the active flow", () => {
    const income = makeRow({ categoryId: "c-income", amount: 5000000 });
    const expense = makeRow({});
    expect(matchesFlowFilter(income, "income", categories)).toBe(true);
    expect(matchesFlowFilter(income, "expense", categories)).toBe(false);
    expect(matchesFlowFilter(expense, "expense", categories)).toBe(true);
    expect(matchesFlowFilter(expense, "income", categories)).toBe(false);
  });

  it("always shows untouched rows so entries can still be added while filtering", () => {
    const empty = makeRow({ item: "", amount: null, categoryId: null });
    expect(matchesFlowFilter(empty, "income", categories)).toBe(true);
    expect(matchesFlowFilter(empty, "expense", categories)).toBe(true);
  });
});
