import { CategoryOption, TransactionRow } from "@/types";

export type FlowFilter = "all" | "income" | "expense";

export const FLOW_FILTER_OPTIONS: { value: FlowFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "income", label: "Income" },
  { value: "expense", label: "Expense" },
];

/**
 * Resolve a row's cash-flow direction. The category's signType is the source
 * of truth (the app forces the amount sign from it); rows without a signed
 * category fall back to the amount's sign. Returns null when it cannot be
 * determined (e.g. an empty row or a zero amount without a category).
 */
export function getRowFlow(
  row: TransactionRow,
  categories: CategoryOption[],
): "income" | "expense" | null {
  const sign = categories.find((c) => c.id === row.categoryId)?.signType;
  if (sign === "income") return "income";
  if (sign === "expense") return "expense";
  if (row.amount !== null && row.amount !== undefined && row.amount !== 0) {
    return row.amount > 0 ? "income" : "expense";
  }
  return null;
}

/**
 * Whether a row should be visible under the given flow filter. Untouched rows
 * (no item, amount, or category — like the trailing ghost row) always pass so
 * the user can keep adding entries while a filter is active.
 */
export function matchesFlowFilter(
  row: TransactionRow,
  filter: FlowFilter,
  categories: CategoryOption[],
): boolean {
  if (filter === "all") return true;
  if (!row.item && !row.amount && !row.categoryId) return true;
  return getRowFlow(row, categories) === filter;
}
