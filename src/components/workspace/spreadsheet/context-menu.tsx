import * as React from "react";
import { Copy, ClipboardPaste, CalendarCheck, ArrowRightLeft } from "lucide-react";
import { TransactionRow } from "@/types";
import { ColumnDef, Table as ReactTable } from "@tanstack/react-table";

interface SpreadsheetContextMenuProps {
  contextMenu: { x: number; y: number; rowIndex: number; colIndex: number } | null;
  onClose: () => void;
  columns: ColumnDef<TransactionRow>[];
  setTableData: React.Dispatch<React.SetStateAction<TransactionRow[]>>;
  table: ReactTable<TransactionRow>;
  selectionRange: { minRow: number; maxRow: number; minCol: number; maxCol: number } | null;
  multiSelections: { minRow: number; maxRow: number; minCol: number; maxCol: number }[];
  onDataChange?: ((data: TransactionRow[]) => void) | undefined;
  handleCopyAction: (rowIndex: number, colIndex: number) => void;
  handlePasteAction: () => void;
  onAutoMapRows?: ((rowIndices: number[], useAI: boolean) => void) | undefined;
}

export function SpreadsheetContextMenu({
  contextMenu,
  onClose,
  columns,
  setTableData,
  table,
  selectionRange,
  multiSelections,
  onDataChange,
  handleCopyAction,
  handlePasteAction,
  onAutoMapRows,
}: SpreadsheetContextMenuProps) {
  if (!contextMenu) return null;

  const colDef = columns[contextMenu.colIndex];
  const key = colDef && "accessorKey" in colDef ? (colDef as { accessorKey: string }).accessorKey : null;
  const row = table.getRowModel().rows[contextMenu.rowIndex]?.original;
  const isDateColumn = key === "date";
  const isDateWarning = isDateColumn && row?.isDateAmbiguous;

  // Cell selections and contextMenu.rowIndex are displayed-row indices (the
  // sorted / filtered view). Resolve them to stable row ids via the current
  // row model so data updates never depend on positional assumptions.
  const updateSelectedRows = (update: (row: TransactionRow) => TransactionRow) => {
    const rows = table.getRowModel().rows;
    const indices = new Set<number>();
    const ranges = [...multiSelections];
    if (selectionRange) ranges.push(selectionRange);
    if (ranges.length > 0) {
      for (const range of ranges) {
        for (let r = range.minRow; r <= range.maxRow; r++) indices.add(r);
      }
    } else {
      indices.add(contextMenu.rowIndex);
    }

    const ids = new Set<string>();
    for (const r of indices) {
      const id = rows[r]?.original.id;
      if (id !== undefined) ids.add(id);
    }

    setTableData((prev) => {
      const newData = prev.map((row) => (ids.has(row.id) ? update(row) : row));
      onDataChange?.(newData);
      return newData;
    });
  };

  return (
    <div
      className="fixed z-50 min-w-40 bg-white dark:bg-zinc-800 border dark:border-zinc-700 shadow-md rounded-md py-1 text-sm text-zinc-800 dark:text-zinc-200"
      style={{
        top: Math.min(contextMenu.y, window.innerHeight - 100),
        left: Math.min(contextMenu.x, window.innerWidth - 160),
      }}
      onClick={(e) => e.stopPropagation()}
    >
      {isDateWarning && (
        <button
          className="w-full text-left px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center gap-2 text-green-600"
          onClick={() => {
            updateSelectedRows((r) => ({ ...r, isDateAmbiguous: false }));
            onClose();
          }}
        >
          <CalendarCheck className="w-4 h-4" /> Confirm Date
        </button>
      )}
      {isDateColumn && (
        <button
          className="w-full text-left px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center gap-2 text-blue-600 dark:text-blue-400"
          onClick={() => {
            updateSelectedRows((r) => {
              const parts = r.date.split("-");
              if (parts.length !== 3) return r;
              const [y, m, d] = parts;
              return { ...r, date: `${y}-${d}-${m}`, isDateAmbiguous: false };
            });
            onClose();
          }}
        >
          <ArrowRightLeft className="w-4 h-4" /> Swap Day & Month
        </button>
      )}
      {isDateColumn && <div className="h-px bg-border my-1 mx-2" />}
      <button
        className="w-full text-left px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center gap-2"
        onClick={() => {
          const selectedRows = new Set<number>();
          const ranges = [...multiSelections];
          if (selectionRange) ranges.push(selectionRange);
          if (ranges.length > 0) {
            for (const range of ranges) {
              for (let r = range.minRow; r <= range.maxRow; r++) {
                selectedRows.add(r);
              }
            }
          } else {
            selectedRows.add(contextMenu.rowIndex);
          }
          onAutoMapRows?.(Array.from(selectedRows), true);
          onClose();
        }}
      >
        <span className="w-4 h-4 text-xs font-bold font-mono">✨</span> Mapping data (Local & AI)
      </button>
      <button
        className="w-full text-left px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center gap-2"
        onClick={() => {
          const selectedRows = new Set<number>();
          const ranges = [...multiSelections];
          if (selectionRange) ranges.push(selectionRange);
          if (ranges.length > 0) {
            for (const range of ranges) {
              for (let r = range.minRow; r <= range.maxRow; r++) {
                selectedRows.add(r);
              }
            }
          } else {
            selectedRows.add(contextMenu.rowIndex);
          }
          onAutoMapRows?.(Array.from(selectedRows), false);
          onClose();
        }}
      >
        <span className="w-4 h-4 text-xs font-bold font-mono">⚡</span> Mapping data Local Only
      </button>
      <div className="h-px bg-border my-1 mx-2" />
      <button
        className="w-full text-left px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center gap-2"
        onClick={() => {
          handleCopyAction(contextMenu.rowIndex, contextMenu.colIndex);
          onClose();
        }}
      >
        <Copy className="w-4 h-4" /> Copy
      </button>
      <button
        className="w-full text-left px-4 py-2 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition-colors flex items-center gap-2"
        onClick={() => {
          handlePasteAction();
          onClose();
        }}
      >
        <ClipboardPaste className="w-4 h-4" /> Paste
      </button>
    </div>
  );
}
