import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createTable, getCoreRowModel, getSortedRowModel } from "@tanstack/react-table";
import { describe, expect, it, vi } from "vitest";
import { CategoryOption, TransactionRow } from "@/types";
import { getColumns } from "./columns";
import { SpreadsheetTable } from "./index";

const categories: CategoryOption[] = [
  { id: "z-category", name: "Belanja" },
  { id: "a-category", name: "Transportasi" },
];

function makeRow(overrides: Partial<TransactionRow>): TransactionRow {
  return {
    id: "row",
    date: "2026-12-21",
    item: "",
    amount: null,
    categoryId: null,
    accountId: null,
    labelIds: [],
    notes: "",
    ...overrides,
  };
}

function sortedIds(data: TransactionRow[], id: string, desc = false) {
  const table = createTable<TransactionRow>({
    data,
    columns: getColumns({ categories, accounts: [], insertRowBelow: vi.fn(), deleteRow: vi.fn() }),
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    state: { sorting: [{ id, desc }] },
    onStateChange: vi.fn(),
    renderFallbackValue: null,
  });
  return table.getRowModel().rows.map((row) => row.id);
}

describe("spreadsheet sorting", () => {
  it("renders sort buttons for Date, Category, Amount, and Item only", () => {
    const markup = renderToStaticMarkup(
      <SpreadsheetTable data={[]} categories={categories} accounts={[]} />,
    );
    for (const label of ["Date", "Category", "Amount", "Item"]) {
      expect(markup).toMatch(new RegExp(`<button[^>]*>[^<]*${label}<svg`));
    }
    for (const label of ["Account", "Labels", "Source"]) {
      expect(markup).not.toMatch(new RegExp(`<button[^>]*>[^<]*${label}<svg`));
    }
  });

  it("sorts Category by its displayed name rather than its ID in both directions", () => {
    const rows = [
      makeRow({ id: "transport", categoryId: "a-category" }),
      makeRow({ id: "shopping", categoryId: "z-category" }),
    ];
    expect(sortedIds(rows, "categoryId")).toEqual(["shopping", "transport"]);
    expect(sortedIds(rows, "categoryId", true)).toEqual(["transport", "shopping"]);
  });

  it("handles missing and unknown categories consistently with their display", () => {
    const rows = [
      makeRow({ id: "known", categoryId: "z-category" }),
      makeRow({ id: "unknown", categoryId: "missing-category" }),
      makeRow({ id: "empty" }),
    ];
    expect(sortedIds(rows, "categoryId")).toEqual(["unknown", "empty", "known"]);
    expect(sortedIds(rows, "categoryId", true)).toEqual(["known", "unknown", "empty"]);
  });

  it("sorts Amount numerically including negative, zero, and empty amounts", () => {
    const rows = [
      makeRow({ id: "empty" }),
      makeRow({ id: "large", amount: 100 }),
      makeRow({ id: "small", amount: 9 }),
      makeRow({ id: "negative", amount: -20 }),
      makeRow({ id: "zero", amount: 0 }),
    ];
    expect(sortedIds(rows, "amount")).toEqual(["negative", "empty", "zero", "small", "large"]);
    expect(sortedIds(rows, "amount", true)).toEqual(["large", "small", "empty", "zero", "negative"]);
  });

  it("sorts Item alphabetically without case affecting the result", () => {
    const rows = [
      makeRow({ id: "last", item: "zebra" }),
      makeRow({ id: "first", item: "Apel" }),
      makeRow({ id: "middle", item: "buku" }),
    ];
    expect(sortedIds(rows, "item")).toEqual(["first", "middle", "last"]);
    expect(sortedIds(rows, "item", true)).toEqual(["last", "middle", "first"]);
  });

  it("keeps the existing Date sorting behavior", () => {
    const rows = [
      makeRow({ id: "newer", date: "2026-12-21" }),
      makeRow({ id: "older", date: "2026-01-01" }),
    ];
    expect(sortedIds(rows, "date")).toEqual(["older", "newer"]);
    expect(sortedIds(rows, "date", true)).toEqual(["newer", "older"]);
  });
});
