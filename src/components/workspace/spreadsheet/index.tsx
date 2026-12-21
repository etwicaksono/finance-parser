"use client";

import * as React from "react";
import {
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getSortedRowModel,
  SortingState,
  RowSelectionState,
  useReactTable,
} from "@tanstack/react-table";
import { useVirtualizer } from "@tanstack/react-virtual";
import { ArrowUp, ArrowDown, ArrowUpDown, Copy, Loader2, Trash2 } from "lucide-react";
import Swal from "sweetalert2";

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { CategoryOption, AccountOption, LabelOption, TransactionRow } from "@/types";
import { KeywordMapping } from "@/features/suggestions/types";
import { serializeLabelIds } from "@/features/labels/label-utils";
import { toast } from "sonner";

import { CategoryDropdown } from "../category-dropdown";
import { AccountDropdown } from "../account-dropdown";
import { FloatingEditor } from "../floating-editor";
import { LabelMultiSelectDropdown } from "./label-multi-select";
import { formatRowsForSheets } from "./sheet-copy";
import { rangeBetween, subtractRangeFromRanges, type CellRange } from "./selection-range";
import { FLOW_FILTER_OPTIONS, matchesFlowFilter, type FlowFilter } from "./flow-filter";

import { getColumns } from "./columns";
import { SpreadsheetContextMenu } from "./context-menu";
import { SelectionStatusBar, type StatMode } from "./selection-status-bar";
import { useSpreadsheetSelection } from "./hooks/use-spreadsheet-selection";
import { CellPos } from "./types";
import {
  applyColumnUpdate,
  getColumnCellValue,
  isColumnDropdown,
  isColumnEditable,
  type ColumnHandlerContext,
} from "./column-handlers";

interface SpreadsheetTableProps {
  data: TransactionRow[];
  categories: CategoryOption[];
  accounts: AccountOption[];
  labels?: LabelOption[];
  contraKeywords?: string[];
  viewMode?: "raw" | "grouped";
  onDataChange?: (data: TransactionRow[]) => void;
  onEditGroupedItems?: (row: TransactionRow) => void;
  onCategoryChange?: (rowId: string, itemString: string, newCategoryId: string) => void;
  onLabelsChange?: (rowId: string, itemString: string, labelIds: string[]) => void;
  onCopyRows?: (rows: TransactionRow[]) => void;
  onResolveDuplicate?: (rowIndex: number, action: "keep" | "remove") => void;
  onAutoMapRows?: (rowIndices: number[], useAI: boolean) => void;
  keywordMappings?: KeywordMapping[];
  showTotals?: boolean;
  onShowTotalsChange?: (checked: boolean) => void;
  emptyMessage?: string;
  loading?: boolean;
  loadingText?: string;
}

const RECENT_ACCOUNTS: string[] = [];
const SORTABLE_COLUMN_IDS = new Set(["date", "categoryId", "amount", "item"]);

export function SpreadsheetTable({
  data,
  categories,
  accounts,
  labels = [],
  contraKeywords = [],
  viewMode = "raw",
  onDataChange,
  onEditGroupedItems,
  onCategoryChange,
  onLabelsChange,
  onCopyRows,
  onResolveDuplicate,
  onAutoMapRows,
  keywordMappings = [],
  showTotals: showTotalsProp,
  onShowTotalsChange,
  emptyMessage = "No data available.",
  loading = false,
  loadingText = "Loading...",
}: SpreadsheetTableProps) {
  const tableId = React.useId().replace(/:/g, "");
  const [tableData, setTableData] = React.useState<TransactionRow[]>(data);
  const [editingCell, setEditingCell] = React.useState<CellPos | null>(null);
  const [statMode, setStatMode] = React.useState<StatMode>("sum");
  const [editValue, setEditValue] = React.useState<string>("");
  const [rowSelection, setRowSelection] = React.useState<RowSelectionState>({});
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [includeHeader, setIncludeHeader] = React.useState(false);
  const [internalShowTotals, setInternalShowTotals] = React.useState(false);
  const showTotals = showTotalsProp ?? internalShowTotals;
  const handleShowTotalsChange = React.useCallback(
    (checked: boolean) => {
      if (showTotalsProp === undefined) {
        setInternalShowTotals(checked);
      }
      onShowTotalsChange?.(checked);
    },
    [showTotalsProp, onShowTotalsChange],
  );
  const [copyFlash, setCopyFlash] = React.useState(false);
  const [flowFilter, setFlowFilter] = React.useState<FlowFilter>("all");

  // Ref to skip ghost row effect when data was just synced from props
  const skipGhostRowRef = React.useRef(false);
  // Id of the trailing placeholder row owned by the table. It stays local until
  // the user actually types into it, so it never leaks into the parent's state.
  const ghostRowIdRef = React.useRef<string | null>(null);

  // Sync external data prop to internal state (must run before ghost row effect)
  React.useEffect(() => {
    skipGhostRowRef.current = true;
    ghostRowIdRef.current = null;
    setTableData(data);
  }, [data]);

  const isRowEmpty = React.useCallback((row: TransactionRow) => {
    return !row.item && !row.amount && !row.categoryId;
  }, []);

  // Reports changes upward with the untouched ghost row stripped out. Once the
  // user fills the ghost row it is no longer empty and is promoted to a real row.
  const reportChange = React.useCallback(
    (newData: TransactionRow[]) => {
      if (!onDataChange) return;
      const ghostId = ghostRowIdRef.current;
      if (ghostId === null) {
        onDataChange(newData);
        return;
      }
      const ghost = newData.find((r) => r.id === ghostId);
      if (ghost && isRowEmpty(ghost)) {
        onDataChange(newData.filter((r) => r.id !== ghostId));
      } else {
        if (ghost) ghostRowIdRef.current = null;
        onDataChange(newData);
      }
    },
    [onDataChange, isRowEmpty]
  );

  // Ghost Row logic
  React.useEffect(() => {
    if (skipGhostRowRef.current) {
      skipGhostRowRef.current = false;
      return;
    }
    if (viewMode === "grouped") return;

    const lastRow = tableData[tableData.length - 1];

    if (!lastRow || !isRowEmpty(lastRow)) {
      // Don't create ghost row when table is completely empty to avoid glitch
      if (tableData.length === 0) return;

      const newRow: TransactionRow = {
        id: crypto.randomUUID(),
        date: lastRow?.date || (new Date().toISOString().split("T")[0] as string),
        item: "",
        amount: null,
        categoryId: null,
        accountId: lastRow ? lastRow.accountId : null,
        labelIds: [],
        notes: "",
        isDuplicate: false,
        source: "manual-input",
      };

      // Purely a UI affordance — the parent is not notified until it holds data.
      ghostRowIdRef.current = newRow.id;
      setTableData([...tableData, newRow]);
    }
  }, [tableData, viewMode, isRowEmpty]);

  const insertRowBelow = React.useCallback((index: number) => {
    setTableData((prev) => {
      const newData = [...prev];
      const sourceRow = newData[index];
      const newRow: TransactionRow = {
        id: crypto.randomUUID(),
        date: sourceRow ? sourceRow.date : "",
        item: "",
        amount: null,
        categoryId: null,
        accountId: sourceRow ? sourceRow.accountId : null,
        labelIds: [],
        notes: "",
      };
      newData.splice(index + 1, 0, newRow);
      reportChange(newData);
      return newData;
    });
  }, [reportChange]);

  const deleteRow = React.useCallback((index: number) => {
    setTableData((prev) => {
      const newData = [...prev];
      newData.splice(index, 1);
      reportChange(newData);
      return newData;
    });
  }, [reportChange]);

  const columns = React.useMemo(
    () =>
      getColumns({
        categories,
        accounts,
        labels,
        viewMode,
        insertRowBelow,
        deleteRow,
        onEditGroupedItems,
        onResolveDuplicate,
      }),
    [categories, accounts, labels, viewMode, insertRowBelow, deleteRow, onEditGroupedItems, onResolveDuplicate]
  );

  const table = useReactTable({
    data: tableData,
    columns,
    // Stable ids so row keys / checkbox selection follow the row, not its
    // position, when the table is sorted or filtered.
    getRowId: (row) => row.id,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    onRowSelectionChange: setRowSelection,
    onSortingChange: setSorting,
    enableSortingRemoval: true,
    globalFilterFn: (row, _columnId, filterValue: FlowFilter) =>
      matchesFlowFilter(row.original, filterValue, categories),
    state: { rowSelection, sorting, globalFilter: flowFilter },
  });

  // Virtualizer for row-level virtualization
  const virtualizer = useVirtualizer({
    count: table.getRowModel().rows.length,
    getScrollElement: () => scrollContainerRef.current?.querySelector(".table-scroll-container") ?? null,
    estimateSize: () => 40,
    overscan: 10,
    measureElement: (el) => el?.getBoundingClientRect().height ?? 40,
  });

  const {
    selectionAnchor,
    setSelectionAnchor,
    setSelectionFocus,
    multiSelections,
    setMultiSelections,
    selectionRange,
    isCellSelected,
    selectionStats,
    isAnySingleCellSelected,
    selectionLabel,
  } = useSpreadsheetSelection(
    // Selection indices point at displayed rows, which may be a filtered /
    // sorted subset of tableData — pass the displayed rows, not the full data.
    table.getRowModel().rows.map((row) => row.original),
    columns
  );

  // Cell selections are index-based, so they no longer point at the same
  // cells once the visible row set changes — clear them with the filter or sort.
  React.useEffect(() => {
    setEditingCell(null);
    setMultiSelections([]);
    setSelectionAnchor(null);
    setSelectionFocus(null);
  }, [flowFilter, sorting, setMultiSelections, setSelectionAnchor, setSelectionFocus]);

  const isDragging = React.useRef(false);
  const isKeyboardNavigating = React.useRef(false);
  const scrollContainerRef = React.useRef<HTMLDivElement>(null);
  const autoScrollInterval = React.useRef<NodeJS.Timeout | null>(null);
  const checkboxShiftRef = React.useRef(false);
  const lastCheckedRowIndex = React.useRef<number | null>(null);
  const lastCheckedValue = React.useRef<boolean>(true);
  // Ctrl+drag that starts on an already-selected cell removes cells instead of
  // adding them. These refs keep the subtract-mode gesture state.
  const isSubtractDragRef = React.useRef(false);
  const subtractDragStartRef = React.useRef<{ rowIndex: number; colIndex: number } | null>(null);
  const subtractBaseRangesRef = React.useRef<CellRange[]>([]);

  // Shared by cell hover and the auto-scroll loop: while a subtract drag is
  // active, sweep the rect under the cursor out of the drag-start selection.
  const applyDragPosition = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      const start = subtractDragStartRef.current;
      if (isSubtractDragRef.current && start) {
        const rect = rangeBetween(start, { rowIndex, colIndex });
        setMultiSelections(subtractRangeFromRanges(subtractBaseRangesRef.current, rect));
      } else {
        setSelectionFocus({ rowIndex, colIndex });
      }
    },
    [setMultiSelections, setSelectionFocus]
  );

  const [contextMenu, setContextMenu] = React.useState<{ x: number; y: number; rowIndex: number; colIndex: number } | null>(null);

  // Column handler context — shared across all cell update operations
  const columnHandlerContext = React.useMemo<ColumnHandlerContext>(() => {
    const ctx: ColumnHandlerContext = {
      categories,
      accounts,
      labels,
      contraKeywords,
      keywordMappings,
    };
    if (onCategoryChange) {
      ctx.onCategoryChange = onCategoryChange;
    }
    if (onLabelsChange) {
      ctx.onLabelsChange = onLabelsChange;
    }
    ctx.notifyUnknownLabels = (unknownTokens: string[]) => {
      toast.warning(`Label tidak dikenal diabaikan: ${unknownTokens.join(", ")}`);
    };
    return ctx;
  }, [categories, accounts, labels, contraKeywords, keywordMappings, onCategoryChange, onLabelsChange]);

  React.useEffect(() => {
    const handleClickOutside = () => setContextMenu(null);
    window.addEventListener("click", handleClickOutside);
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape") setContextMenu(null);
    });
    return () => {
      window.removeEventListener("click", handleClickOutside);
    };
  }, []);

  React.useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (!isDragging.current) {
        if (autoScrollInterval.current) {
          clearInterval(autoScrollInterval.current);
          autoScrollInterval.current = null;
        }
        return;
      }

      const container = scrollContainerRef.current?.querySelector(".table-scroll-container");
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const y = e.clientY;
      const threshold = 50; // pixels from edge to start scrolling
      let scrollSpeed = 0;

      if (y < rect.top + threshold) {
        scrollSpeed = -15; // scroll up
      } else if (y > rect.bottom - threshold) {
        scrollSpeed = 15; // scroll down
      }

      if (scrollSpeed !== 0) {
        if (!autoScrollInterval.current) {
          autoScrollInterval.current = setInterval(() => {
            if (!isDragging.current) {
              if (autoScrollInterval.current) clearInterval(autoScrollInterval.current);
              autoScrollInterval.current = null;
              return;
            }
            container.scrollBy(0, scrollSpeed);

            // Find cell under cursor to update selection
            const el = document.elementFromPoint(e.clientX, e.clientY);
            if (el) {
              const cell = el.closest("td");
              if (cell) {
                const rIdx = parseInt(cell.getAttribute("data-row-index") || "-1");
                const cIdx = parseInt(cell.getAttribute("data-col-index") || "-1");
                if (rIdx >= 0 && cIdx >= 0) {
                  applyDragPosition(rIdx, cIdx);
                }
              }
            }
          }, 20);
        }
      } else {
        if (autoScrollInterval.current) {
          clearInterval(autoScrollInterval.current);
          autoScrollInterval.current = null;
        }
      }
    };

    const stopDrag = () => {
      isDragging.current = false;
      isSubtractDragRef.current = false;
      subtractDragStartRef.current = null;
      subtractBaseRangesRef.current = [];
      if (autoScrollInterval.current) {
        clearInterval(autoScrollInterval.current);
        autoScrollInterval.current = null;
      }
    };

    window.addEventListener("mousemove", handleMouseMove);
    window.addEventListener("mouseup", stopDrag);
    return () => {
      window.removeEventListener("mousemove", handleMouseMove);
      window.removeEventListener("mouseup", stopDrag);
      if (autoScrollInterval.current) clearInterval(autoScrollInterval.current);
    };
  }, [setSelectionFocus, applyDragPosition]);

  const getCellValue = React.useCallback(
    (row: TransactionRow, colKey: string): string => getColumnCellValue(row, colKey, columnHandlerContext),
    [columnHandlerContext]
  );

  // Copy selection range as TSV
  const copySelectionToClipboard = React.useCallback(() => {
    if (!selectionRange && multiSelections.length === 0) return;

    const ranges = [...multiSelections];
    if (selectionRange) ranges.push(selectionRange);

    let minR = Infinity;
    let maxR = -Infinity;
    let minC = Infinity;
    let maxC = -Infinity;
    
    for (const r of ranges) {
      minR = Math.min(minR, r.minRow);
      maxR = Math.max(maxR, r.maxRow);
      minC = Math.min(minC, r.minCol);
      maxC = Math.max(maxC, r.maxCol);
    }

    const rows = table.getRowModel().rows;

    const isCellInSelection = (rowIndex: number, colIndex: number) =>
      ranges.some(
        (range) =>
          rowIndex >= range.minRow &&
          rowIndex <= range.maxRow &&
          colIndex >= range.minCol &&
          colIndex <= range.maxCol,
      );

    // Full-row selection: when the selected cells cover every export column
    // (Date, Account, Category, Labels, Amount, Item — Source is app-only and
    // never part of the Google Sheets output) for every row inside the
    // selection's bounding box, copy using the Google Sheets layout of
    // "Copy Selected Rows" (Date | Account | Category | Amount | Item | <empty>
    // | Labels) instead of pasting the in-app UI column order.
    const dataColumns = columns
      .map((col, index) => ({
        index,
        key: "accessorKey" in col ? (col as { accessorKey: string }).accessorKey : null,
      }))
      .filter((d): d is { index: number; key: string } => Boolean(d.key))
      .filter((d) => d.key !== "receiptName")
      .map((d) => d.index);

    let isFullDataRowSelection = dataColumns.length > 0;
    if (isFullDataRowSelection) {
      outer: for (let r = minR; r <= maxR; r++) {
        for (const c of dataColumns) {
          if (!isCellInSelection(r, c)) {
            isFullDataRowSelection = false;
            break outer;
          }
        }
      }
    }

    if (isFullDataRowSelection) {
      const rowsToCopy = rows.slice(minR, maxR + 1);
      const finalTsv = formatRowsForSheets(rowsToCopy.map((row) => row.original), {
        labels,
        categories,
        accounts,
        includeHeader,
      });
      navigator.clipboard.writeText(finalTsv).then(() => {
        setCopyFlash(true);
        setTimeout(() => setCopyFlash(false), 600);
        if (onCopyRows) {
          onCopyRows(rowsToCopy.map((row) => row.original));
        }
      });
      return;
    }

    const sanitize = (s: string) => {
      if (s.includes("\n") || s.includes("\r") || s.includes("\t") || s.includes('"')) {
        return `"${s.replace(/"/g, '""')}"`;
      }
      return s;
    };

    const tsv: string[] = [];
    const copiedOriginals: TransactionRow[] = [];
    
    const checkIsCellSelected = (rowIndex: number, colIndex: number) => {
      return ranges.some(range => 
        rowIndex >= range.minRow &&
        rowIndex <= range.maxRow &&
        colIndex >= range.minCol &&
        colIndex <= range.maxCol
      );
    };

    for (let r = minR; r <= maxR; r++) {
      const row = rows[r];
      if (!row) continue;
      
      let hasSelectedCellInRow = false;
      const rowValues: string[] = [];
      
      for (let c = minC; c <= maxC; c++) {
        if (!checkIsCellSelected(r, c)) {
           rowValues.push("");
           continue;
        }
        hasSelectedCellInRow = true;

        const colDef = columns[c];
        const key = colDef && "accessorKey" in colDef ? (colDef as { accessorKey: string }).accessorKey : null;
        if (key === "notes") continue;
        if (!key) {
          rowValues.push("");
          continue;
        }
        rowValues.push(sanitize(getCellValue(row.original, key)));
      }
      if (hasSelectedCellInRow) {
        copiedOriginals.push(row.original);
        tsv.push(rowValues.join("\t"));
      }
    }

    navigator.clipboard.writeText(tsv.join("\n")).then(() => {
      setCopyFlash(true);
      setTimeout(() => setCopyFlash(false), 600);
      
      if (onCopyRows) {
        onCopyRows(copiedOriginals);
      }
    });
  }, [selectionRange, multiSelections, table, columns, getCellValue, onCopyRows, labels, categories, accounts, includeHeader]);

  // Copy All / Copy Selected Rows button
  // Output is remapped to the Google Sheets column layout used by the user:
  // Date | Account | Category | Amount | Item | <empty> | Labels
  const handleCopyRows = React.useCallback(() => {
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    const rowsToCopy = selectedRows.length > 0 ? selectedRows : table.getRowModel().rows;
    if (rowsToCopy.length === 0) return;

    const finalTsv = formatRowsForSheets(
      rowsToCopy.map((r) => r.original),
      { labels, categories, accounts, includeHeader },
    );

    navigator.clipboard.writeText(finalTsv).then(() => {
      setCopyFlash(true);
      setTimeout(() => setCopyFlash(false), 600);
      if (onCopyRows) {
        onCopyRows(rowsToCopy.map((r) => r.original));
      }
    });
  }, [table, categories, accounts, labels, onCopyRows, includeHeader]);

  const handleDeleteSelectedRows = React.useCallback(() => {
    const selectedRows = table.getFilteredSelectedRowModel().rows;
    if (selectedRows.length === 0) return;

    const selectedIds = new Set(selectedRows.map((r) => r.original.id));
    const newData = tableData.filter((row) => !selectedIds.has(row.id));

    setTableData(newData);
    setRowSelection({});
    reportChange(newData);
  }, [table, tableData, reportChange]);

  const focusCell = React.useCallback((row: number, col: number) => {
    isKeyboardNavigating.current = true;
    setTimeout(() => {
      const el = document.querySelector(`[data-row-index="${row}"][data-col-index="${col}"]`) as HTMLElement;
      el?.focus();
      setTimeout(() => {
        isKeyboardNavigating.current = false;
      }, 50);
    }, 0);
  }, []);

  const startEditing = React.useCallback(
    (rowIndex: number, colIndex: number, initialValue?: string) => {
      const colDef = columns[colIndex];
      if (!colDef || !("accessorKey" in colDef)) return;
      const key = (colDef as { accessorKey: string }).accessorKey;
      if (!isColumnEditable(key)) return;

      const row = table.getRowModel().rows[rowIndex]?.original;
      if (!row) return;

      if (viewMode === "grouped" && key === "item") {
        if (onEditGroupedItems) {
          onEditGroupedItems(row);
        }
        return;
      }

      setEditingCell({ rowIndex, colIndex });
      if (initialValue !== undefined) {
        setEditValue(initialValue);
      } else if (key === "labelIds") {
        // The raw cell value is a list of label ids (e.g. "abc,def"). Showing
        // it in the editor's search box is confusing and filters the list to
        // nothing; labels render as names inside the dropdown instead.
        setEditValue("");
      } else {
        const val = row[key as keyof TransactionRow];
        setEditValue(val !== null && val !== undefined ? String(val) : "");
      }
    },
    [columns, table, viewMode, onEditGroupedItems]
  );

  // Cell update is delegated to per-column handlers via the registry.
  // See column-handlers.ts for each column's specific update logic.

  const saveEdit = React.useCallback(
    (rowIndex: number, colIndex: number, explicitValue?: string) => {
      setEditingCell((prev) => {
        if (!prev) {
          return prev;
        }
        if (prev.rowIndex !== rowIndex || prev.colIndex !== colIndex) {
          return prev;
        }
        const colDef = columns[colIndex];
        if (!colDef || !("accessorKey" in colDef)) {
          return null;
        }
        const key = (colDef as { accessorKey: string }).accessorKey;
        const newData = [...tableData];
        const rowData = table.getRowModel().rows[rowIndex];
        const origIndex = rowData ? rowData.index : rowIndex;
        const row = { ...newData[origIndex] } as TransactionRow;
        const valToSave = explicitValue !== undefined ? explicitValue : editValue;

        applyColumnUpdate(row, key, valToSave, columnHandlerContext);

        newData[origIndex] = row as TransactionRow;
        setTableData(newData);
        reportChange(newData);
        return null;
      });
    },
    [columns, editValue, tableData, columnHandlerContext, reportChange, table]
  );

  // --- Navigation helpers (shared across all editor types) ---

  const saveAndMoveDown = React.useCallback(
    (rowIndex: number, colIndex: number, value?: string) => {
      saveEdit(rowIndex, colIndex, value);
      const nextRow = Math.min(table.getRowModel().rows.length - 1, rowIndex + 1);
      setSelectionAnchor({ rowIndex: nextRow, colIndex });
      setSelectionFocus({ rowIndex: nextRow, colIndex });
      focusCell(nextRow, colIndex);
    },
    [saveEdit, table, focusCell, setSelectionAnchor, setSelectionFocus]
  );

  const saveAndMoveRight = React.useCallback(
    (rowIndex: number, colIndex: number, value?: string) => {
      saveEdit(rowIndex, colIndex, value);
      const nextCol = Math.min(columns.length - 1, colIndex + 1);
      setSelectionAnchor({ rowIndex, colIndex: nextCol });
      setSelectionFocus({ rowIndex, colIndex: nextCol });
      focusCell(rowIndex, nextCol);
    },
    [saveEdit, columns, focusCell, setSelectionAnchor, setSelectionFocus]
  );

  const cancelEdit = React.useCallback(
    (rowIndex: number, colIndex: number) => {
      setEditingCell(null);
      focusCell(rowIndex, colIndex);
    },
    [focusCell]
  );

  // --- Checkbox click handler (supports Shift+click range selection) ---

  const handleCheckboxClick = React.useCallback(
    (rowIndex: number, value: boolean) => {
      if (checkboxShiftRef.current && lastCheckedRowIndex.current !== null) {
        // Shift+click: select or deselect all rows from last checked to current
        const start = Math.min(lastCheckedRowIndex.current, rowIndex);
        const end = Math.max(lastCheckedRowIndex.current, rowIndex);
        const newSelection: RowSelectionState = { ...rowSelection };
        for (let i = start; i <= end; i++) {
          const r = table.getRowModel().rows[i];
          if (r) {
            if (lastCheckedValue.current) {
              newSelection[r.id] = true;
            } else {
              delete newSelection[r.id];
            }
          }
        }
        setRowSelection(newSelection);
      } else {
        // Normal click: toggle single row
        const r = table.getRowModel().rows[rowIndex];
        if (r) {
          const newSelection: RowSelectionState = { ...rowSelection };
          if (value) {
            newSelection[r.id] = true;
          } else {
            delete newSelection[r.id];
          }
          setRowSelection(newSelection);
        }
        lastCheckedValue.current = value;
      }
      lastCheckedRowIndex.current = rowIndex;
    },
    [rowSelection, table]
  );

  // --- Cell editor renderer (dispatches to the right editor per column) ---

  const renderCellEditor = React.useCallback(
    (colKey: string, rowIndex: number, colIndex: number): React.ReactNode => {
      switch (colKey) {
        case "accountId":
          return (
            <AccountDropdown
              options={accounts}
              recentIds={RECENT_ACCOUNTS}
              value={accounts.some((a) => a.id === editValue) ? editValue : null}
              initialSearch={accounts.some((a) => a.id === editValue) ? "" : editValue}
              onSelect={(newVal) => saveAndMoveDown(rowIndex, colIndex, newVal || "")}
              onTab={(newVal) => saveAndMoveRight(rowIndex, colIndex, newVal || "")}
              onClose={() => cancelEdit(rowIndex, colIndex)}
            />
          );
        case "categoryId":
          return (
            <CategoryDropdown
              options={categories}
              value={categories.some((c) => c.id === editValue) ? editValue : null}
              initialSearch={categories.some((c) => c.id === editValue) ? "" : editValue}
              onSelect={(newVal) => saveAndMoveDown(rowIndex, colIndex, newVal || "")}
              onTab={(newVal) => saveAndMoveRight(rowIndex, colIndex, newVal || "")}
              onClose={() => cancelEdit(rowIndex, colIndex)}
            />
          );
        case "labelIds": {
          const rowModel = table.getRowModel().rows[rowIndex];
          const origIndex = rowModel ? rowModel.index : rowIndex;
          const currentRow = tableData[origIndex];
          const currentIds = Array.isArray(currentRow?.labelIds) ? currentRow!.labelIds : [];
          const isSerialized = editValue.trim().startsWith("[");
          return (
            <LabelMultiSelectDropdown
              options={labels}
              initialIds={currentIds}
              initialSearch={isSerialized ? "" : editValue}
              onCommitDown={(ids) => saveAndMoveDown(rowIndex, colIndex, serializeLabelIds(ids))}
              onCommitRight={(ids) => saveAndMoveRight(rowIndex, colIndex, serializeLabelIds(ids))}
              onCommitStay={(ids) => saveEdit(rowIndex, colIndex, serializeLabelIds(ids))}
              onCancel={() => cancelEdit(rowIndex, colIndex)}
            />
          );
        }
        case "date":
          return (
            <input
              type="date"
              ref={(el) => {
                if (el && !el.dataset.pickerOpened) {
                  el.dataset.pickerOpened = "true";
                  el.focus();
                  try {
                    el.showPicker();
                  } catch {
                    // showPicker() can throw if not supported
                  }
                }
              }}
              className="h-full w-full bg-transparent px-2 py-2 outline-none"
              value={editValue}
              onChange={(e) => setEditValue(e.target.value)}
              onBlur={() => saveEdit(rowIndex, colIndex)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.stopPropagation();
                  e.preventDefault();
                  saveEdit(rowIndex, colIndex);
                  const nextRow = Math.min(table.getRowModel().rows.length - 1, rowIndex + 1);
                  focusCell(nextRow, colIndex);
                }
              }}
            />
          );
        default:
          return null; // text columns use FloatingEditor, handled in JSX
      }
    },
    [accounts, categories, labels, editValue, saveAndMoveDown, saveAndMoveRight, cancelEdit, saveEdit, tableData, focusCell, table]
  );

  // Mouse handlers for drag-selection
  const handleCellMouseDown = (e: React.MouseEvent, rowIndex: number, colIndex: number, isSelectCol: boolean) => {
    if (isSelectCol) return;
    if (editingCell) return;

    if (e.button === 2) return; // Let onContextMenu handle right clicks

    // Prevent text selection in the browser while dragging across cells
    e.preventDefault();

    if (e.ctrlKey || e.metaKey) {
      if (isCellSelected(rowIndex, colIndex)) {
        // Toggle off: Ctrl+click/drag that starts on an already-selected cell
        // removes cells instead of adding them. Drag-start selection is kept as
        // the base and the swept rectangle is subtracted from it live while the
        // user drags; a plain click removes just that one cell.
        const baseRanges = [...multiSelections];
        if (selectionRange) baseRanges.push(selectionRange);

        isSubtractDragRef.current = true;
        subtractDragStartRef.current = { rowIndex, colIndex };
        subtractBaseRangesRef.current = baseRanges;

        const rect = rangeBetween({ rowIndex, colIndex }, { rowIndex, colIndex });
        setMultiSelections(subtractRangeFromRanges(baseRanges, rect));
        setSelectionAnchor(null);
        setSelectionFocus(null);
      } else {
        // Add mode: Ctrl+click/drag from an unselected cell extends the selection.
        isSubtractDragRef.current = false;
        subtractDragStartRef.current = null;
        if (selectionRange) {
          setMultiSelections((prev) => [...prev, selectionRange]);
        }
        setSelectionAnchor({ rowIndex, colIndex });
        setSelectionFocus({ rowIndex, colIndex });
      }
    } else if (e.shiftKey && selectionAnchor) {
      // Extend current selection
      isSubtractDragRef.current = false;
      subtractDragStartRef.current = null;
      setSelectionFocus({ rowIndex, colIndex });
    } else {
      // Start new selection
      isSubtractDragRef.current = false;
      subtractDragStartRef.current = null;
      setMultiSelections([]);
      setSelectionAnchor({ rowIndex, colIndex });
      setSelectionFocus({ rowIndex, colIndex });
    }

    focusCell(rowIndex, colIndex);
    isDragging.current = true;
  };

  const handleCellMouseEnter = (rowIndex: number, colIndex: number, isSelectCol: boolean) => {
    if (!isDragging.current || isSelectCol) return;
    applyDragPosition(rowIndex, colIndex);
    focusCell(rowIndex, colIndex);
  };

  const processPasteData = React.useCallback(
    (clipboardText: string) => {
      if (editingCell) return;

      const parsedRows = clipboardText.split(/\r?\n/).map((row) => row.split("\t"));
      const lastRow = parsedRows[parsedRows.length - 1];
      if (lastRow && lastRow.length === 1 && lastRow[0] === "") {
        parsedRows.pop();
      }
      if (parsedRows.length === 0) return;

      let startRow = selectionAnchor?.rowIndex ?? 0;
      let startCol = selectionAnchor?.colIndex ?? 0;

      const isSingleValuePaste = parsedRows.length === 1 && parsedRows[0]?.length === 1;

      setTableData((prev) => {
        const newData = [...prev];

        // Behavior 1: Pasting single value into a larger selected range (fill range)
        const ranges = [...multiSelections];
        if (selectionRange) ranges.push(selectionRange);
        const isMultiCellSelection = ranges.length > 1 || (selectionRange && (selectionRange.minRow !== selectionRange.maxRow || selectionRange.minCol !== selectionRange.maxCol));

        if (isSingleValuePaste && isMultiCellSelection) {
          const val = parsedRows[0]?.[0] || "";
          const processed = new Set<string>();
          for (const range of ranges) {
            for (let r = range.minRow; r <= range.maxRow; r++) {
              const rowData = table.getRowModel().rows[r];
              const origIndex = rowData ? rowData.index : r;
              const row = { ...newData[origIndex] } as TransactionRow;
              let rowChanged = false;
              for (let c = range.minCol; c <= range.maxCol; c++) {
                const keyStr = `${r},${c}`;
                if (processed.has(keyStr)) continue;
                processed.add(keyStr);

                const colDef = columns[c];
                if (colDef && "accessorKey" in colDef) {
                  const key = (colDef as { accessorKey: string }).accessorKey;
                  if (key !== "select" && key !== "actions") {
                    applyColumnUpdate(row, key, val, columnHandlerContext);
                    rowChanged = true;
                  }
                }
              }
              if (rowChanged) newData[origIndex] = row;
            }
          }
        }
        // Behavior 2: Pasting standard multiline/multicol data starting at anchor
        else {
          for (let r = 0; r < parsedRows.length; r++) {
            const targetRow = startRow + r;
            if (targetRow >= newData.length) {
              // Optional: expand rows if needed
              const sourceRow = newData[newData.length - 1];
              newData.push({
                id: crypto.randomUUID(),
                date: sourceRow ? sourceRow.date : "",
                item: "",
                amount: null,
                categoryId: null,
                accountId: sourceRow ? sourceRow.accountId : null,
                labelIds: [],
                notes: "",
              });
            }

            const rowData = table.getRowModel().rows[targetRow];
            const origIndex = rowData ? rowData.index : newData.length - 1;
            const row = { ...newData[origIndex] } as TransactionRow;
            let rowChanged = false;
            const currentRow = parsedRows[r];
            if (!currentRow) continue;

            for (let c = 0; c < currentRow.length; c++) {
              const targetCol = startCol + c;
              if (targetCol >= columns.length) continue;
              const colDef = columns[targetCol];
              if (colDef && "accessorKey" in colDef) {
                const key = (colDef as { accessorKey: string }).accessorKey;
                if (key !== "select" && key !== "actions") {
                  applyColumnUpdate(row, key, currentRow[c] || "", columnHandlerContext);
                  rowChanged = true;
                }
              }
            }
            if (rowChanged) newData[origIndex] = row;
          }
        }

        reportChange(newData);
        return newData;
      });
    },
    [editingCell, selectionAnchor, selectionRange, multiSelections, columns, columnHandlerContext, reportChange, table]
  );

  const handleCopyAction = React.useCallback(
    (rIndex: number, cIndex: number) => {
      const colDef = columns[cIndex];
      const isSelectCol = colDef && colDef.id === "select";
      const key = colDef && "accessorKey" in colDef ? (colDef as { accessorKey: string }).accessorKey : "";

      if (selectionRange || multiSelections.length > 0) {
        copySelectionToClipboard();
      } else if (!isSelectCol) {
        // No range selection — copy single focused cell
        const row = table.getRowModel().rows[rIndex]?.original;
        if (row && key) {
          navigator.clipboard.writeText(getCellValue(row, key)).then(() => {
            setCopyFlash(true);
            setTimeout(() => setCopyFlash(false), 600);
          });
        }
      }
    },
    [selectionRange, multiSelections, columns, table, copySelectionToClipboard, getCellValue]
  );

  const handlePasteAction = React.useCallback(() => {
    if (!navigator.clipboard) {
      Swal.fire("Error", "Browser Anda tidak mendukung akses Clipboard otomatis. Silakan gunakan browser terbaru.", "error");
      return;
    }
    navigator.clipboard
      .readText()
      .then((text) => {
        if (text) {
          try {
            processPasteData(text);
          } catch (err: unknown) {
            Swal.fire("Paste Error", err instanceof Error ? err.message : String(err), "error");
          }
        }
      })
      .catch((err) => {
        console.error("Failed to read clipboard:", err);
        Swal.fire("Akses Ditolak", "Gagal membaca clipboard. Pastikan Anda mengizinkan akses clipboard saat muncul popup di browser.", "warning");
      });
  }, [processPasteData]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTableCellElement>, rowIndex: number, colIndex: number) => {
    const isEditing = editingCell?.rowIndex === rowIndex && editingCell?.colIndex === colIndex;
    const colDef = columns[colIndex];
    const isSelectCol = colDef && colDef.id === "select";
    const key = colDef && "accessorKey" in colDef ? (colDef as { accessorKey: string }).accessorKey : "";
    const isDropdown = isColumnDropdown(key);

    if (isEditing) {
      if (isDropdown) return;
      if (e.key === "Enter") {
        e.preventDefault();
        saveEdit(rowIndex, colIndex);
        const nextRow = Math.min(table.getRowModel().rows.length - 1, rowIndex + 1);
        setSelectionAnchor({ rowIndex: nextRow, colIndex });
        setSelectionFocus({ rowIndex: nextRow, colIndex });
        focusCell(nextRow, colIndex);
      } else if (e.key === "Escape") {
        e.preventDefault();
        setEditingCell(null);
        focusCell(rowIndex, colIndex);
      } else if (e.key === "Tab") {
        e.preventDefault();
        saveEdit(rowIndex, colIndex);
        const nextCol = Math.min(columns.length - 1, colIndex + 1);
        setSelectionAnchor({ rowIndex, colIndex: nextCol });
        setSelectionFocus({ rowIndex, colIndex: nextCol });
        focusCell(rowIndex, nextCol);
      }
      return;
    }

    // Ctrl+C: copy selection range (or single cell if no range)
    if (e.key.toLowerCase() === "c" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handleCopyAction(rowIndex, colIndex);
      return;
    }

    let nextRow = rowIndex;
    let nextCol = colIndex;

    const isShift = e.shiftKey;

    if (e.key === "Delete" || e.key === "Backspace") {
      e.preventDefault();
      setTableData((prev) => {
        const newData = [...prev];
        let changed = false;

        const ranges = [...multiSelections];
        if (selectionRange) ranges.push(selectionRange);
        const isMultiCellSelection = ranges.length > 1 || (selectionRange && (selectionRange.minRow !== selectionRange.maxRow || selectionRange.minCol !== selectionRange.maxCol));

        if (isMultiCellSelection) {
          const processed = new Set<string>();
          for (const range of ranges) {
            for (let r = range.minRow; r <= range.maxRow; r++) {
              const rowData = table.getRowModel().rows[r];
              const origIndex = rowData ? rowData.index : r;
              const row = { ...newData[origIndex] } as TransactionRow;
              let rowChanged = false;
              for (let c = range.minCol; c <= range.maxCol; c++) {
                const keyStr = `${r},${c}`;
                if (processed.has(keyStr)) continue;
                processed.add(keyStr);

                const colDef = columns[c];
                if (colDef && "accessorKey" in colDef) {
                  const k = (colDef as { accessorKey: string }).accessorKey;
                  if (k !== "select" && k !== "actions") {
                    applyColumnUpdate(row, k, "", columnHandlerContext);
                    rowChanged = true;
                  }
                }
              }
              if (rowChanged) newData[origIndex] = row;
              changed = changed || rowChanged;
            }
          }
        } else if (!isSelectCol) {
          if (key && key !== "select" && key !== "actions") {
            const rowData = table.getRowModel().rows[rowIndex];
            const origIndex = rowData ? rowData.index : rowIndex;
            const row = { ...newData[origIndex] } as TransactionRow;
            applyColumnUpdate(row, key, "", columnHandlerContext);
            newData[origIndex] = row;
            changed = true;
          }
        }

        if (changed) {
          reportChange(newData);
        }
        return newData;
      });
      return;
    }

    if (e.key === "ArrowUp") {
      e.preventDefault();
      nextRow = Math.max(0, rowIndex - 1);
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      nextRow = Math.min(table.getRowModel().rows.length - 1, rowIndex + 1);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      nextCol = Math.max(0, colIndex - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      nextCol = Math.min(columns.length - 1, colIndex + 1);
    } else if (e.key === "Enter" && !isSelectCol) {
      e.preventDefault();
      nextRow = Math.min(table.getRowModel().rows.length - 1, rowIndex + 1);
    } else if (e.key === "F2" && !isSelectCol) {
      e.preventDefault();
      startEditing(rowIndex, colIndex);
      return;
    } else if (e.key === " " && isSelectCol) {
      return;
    } else if (e.key.toLowerCase() === "v" && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      handlePasteAction();
      return;
    } else if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && !isSelectCol) {
      startEditing(rowIndex, colIndex, e.key);
      e.preventDefault();
      return;
    } else {
      return;
    }

    if (nextRow !== rowIndex || nextCol !== colIndex) {
      if (isShift) {
        // Extend selection with Shift+Arrow
        if (!selectionAnchor) setSelectionAnchor({ rowIndex, colIndex });
        setSelectionFocus({ rowIndex: nextRow, colIndex: nextCol });
      } else {
        // Move selection anchor
        setMultiSelections([]);
        setSelectionAnchor({ rowIndex: nextRow, colIndex: nextCol });
        setSelectionFocus({ rowIndex: nextRow, colIndex: nextCol });
      }
      focusCell(nextRow, nextCol);
    }
  };

  return (
    <div className="flex flex-1 min-h-0 flex-col bg-background">
      <div className="flex items-center justify-between border-b px-4 py-3">
        <div className="flex items-center gap-3">
          <h2 className="font-semibold">Spreadsheet</h2>
          {selectionLabel && (
            <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">{selectionLabel}</span>
          )}
        </div>
        <div className="flex items-center gap-2">
          {selectionRange && !isAnySingleCellSelected && (
            <Button size="sm" variant="default" onClick={copySelectionToClipboard} className={copyFlash ? "bg-green-600" : ""}>
              <Copy className="mr-2 h-4 w-4" />
              Copy Selection
            </Button>
          )}
          {Object.keys(rowSelection).length > 0 && (
            <Button
              size="sm"
              variant="destructive"
              onClick={() => {
                const count = Object.keys(rowSelection).length;
                Swal.fire({
                  title: "Hapus baris terpilih?",
                  text: `${count} baris akan dihapus.`,
                  icon: "warning",
                  showCancelButton: true,
                  confirmButtonText: "Hapus",
                  cancelButtonText: "Batal",
                  confirmButtonColor: "#dc2626",
                }).then((result) => {
                  if (result.isConfirmed) {
                    handleDeleteSelectedRows();
                  }
                });
              }}
            >
              <Trash2 className="mr-2 h-4 w-4" />
              Delete ({Object.keys(rowSelection).length})
            </Button>
          )}
          <div className="flex items-center gap-1 mr-2" role="group" aria-label="Filter by cash flow">
            {FLOW_FILTER_OPTIONS.map(({ value, label }) => (
              <Button
                key={value}
                size="sm"
                variant={flowFilter === value ? "secondary" : "ghost"}
                onClick={() => setFlowFilter(value)}
              >
                {label}
              </Button>
            ))}
          </div>
          <div className="flex items-center space-x-2 mr-2">
            <Checkbox
              id="show-totals"
              checked={showTotals}
              onCheckedChange={(checked) => handleShowTotalsChange(checked === true)}
            />
            <label
              htmlFor="show-totals"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-muted-foreground"
            >
              Show totals
            </label>
          </div>
          <div className="flex items-center space-x-2 mr-2">
            <Checkbox
              id="include-header"
              checked={includeHeader}
              onCheckedChange={(checked) => setIncludeHeader(checked === true)}
            />
            <label
              htmlFor="include-header"
              className="text-sm font-medium leading-none peer-disabled:cursor-not-allowed peer-disabled:opacity-70 text-muted-foreground"
            >
              Include header
            </label>
          </div>
          <Button
            size="sm"
            variant="outline"
            onClick={handleCopyRows}
            disabled={tableData.length === 0}
            className={copyFlash && (!selectionRange || isAnySingleCellSelected) ? "bg-green-600/10 border-green-600 text-green-600" : ""}
          >
            <Copy className="mr-2 h-4 w-4" />
            {Object.keys(rowSelection).length > 0 ? "Copy Selected Rows" : "Copy All Rows"}
          </Button>
        </div>
      </div>
      <div className="flex-1 min-h-0 relative" ref={scrollContainerRef}>
        {loading && (
          <div className="absolute inset-0 z-[100] flex flex-col items-center justify-center bg-background/90">
            <Loader2 className="h-8 w-8 animate-spin text-primary mb-4" />
            <p className="text-sm font-medium">{loadingText}</p>
          </div>
        )}
        <Table
          className="border-collapse table-fixed"
          containerClassName="absolute inset-0 overflow-auto table-scroll-container"
        >
          <colgroup>
            {table.getAllColumns().map((col) => (
              <col key={col.id} style={{ width: col.getSize() }} />
            ))}
          </colgroup>
          <TableHeader className="sticky top-0 z-10 bg-muted/50 backdrop-blur-md">
            {table.getHeaderGroups().map((headerGroup) => (
              <TableRow key={headerGroup.id}>
                {headerGroup.headers.map((header, colIndex) => (
                  <TableHead
                    key={header.id}
                    className="border-r border-border font-semibold text-muted-foreground p-0 px-2 h-10 select-none"
                    aria-sort={SORTABLE_COLUMN_IDS.has(header.column.id)
                      ? header.column.getIsSorted() === "asc" ? "ascending" : header.column.getIsSorted() === "desc" ? "descending" : "none"
                      : undefined}
                    onClick={() => {
                      // Click on column header → select entire column
                      const colDef = columns[colIndex];
                      if (colDef?.id === "select") return;
                      const lastRow = table.getRowModel().rows.length - 1;
                      if (lastRow < 0) return;
                      setMultiSelections([]);
                      setSelectionAnchor({ rowIndex: 0, colIndex });
                      setSelectionFocus({ rowIndex: lastRow, colIndex });
                      focusCell(0, colIndex);
                    }}
                  >
                    {header.isPlaceholder ? null : SORTABLE_COLUMN_IDS.has(header.column.id) ? (
                      <Button
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          header.column.toggleSorting(header.column.getIsSorted() === "asc");
                        }}
                        className="flex items-center p-0 h-10 w-full justify-start rounded-none hover:bg-transparent px-2 -mx-2"
                      >
                        {flexRender(header.column.columnDef.header, header.getContext())}
                        {header.column.getIsSorted() === "asc" ? (
                          <ArrowUp className="ml-2 h-4 w-4" />
                        ) : header.column.getIsSorted() === "desc" ? (
                          <ArrowDown className="ml-2 h-4 w-4" />
                        ) : (
                          <ArrowUpDown className="ml-2 h-4 w-4 opacity-50" />
                        )}
                      </Button>
                    ) : flexRender(header.column.columnDef.header, header.getContext())}
                  </TableHead>
                ))}
              </TableRow>
            ))}
          </TableHeader>
          <TableBody>
            {table.getRowModel().rows?.length ? (
              <>
                {(() => {
                  const items = virtualizer.getVirtualItems();
                  const paddingTop = items.length > 0 ? items[0]!.start : 0;
                  const paddingBottom = items.length > 0 ? virtualizer.getTotalSize() - items[items.length - 1]!.end : 0;
                  return (
                    <>
                      {paddingTop > 0 && (
                        <tr><td colSpan={columns.length} style={{ height: paddingTop, padding: 0, border: "none" }} /></tr>
                      )}
                      {items.map((virtualRow) => {
                        const row = table.getRowModel().rows[virtualRow.index];
                        if (!row) return null;
                        const rowIndex = virtualRow.index;
                        return (
                          <TableRow
                            key={row.id}
                            ref={virtualizer.measureElement}
                            data-index={virtualRow.index}
                            data-state={row.getIsSelected() && "selected"}
                            className="hover:bg-muted/30"
                          >
                      {row.getVisibleCells().map((cell, colIndex) => {
                        const isEditing = editingCell?.rowIndex === rowIndex && editingCell?.colIndex === colIndex;
                        const isDropdown = isColumnDropdown(cell.column.id);
                        const isSelectCol = cell.column.id === "select";
                        const selected = !isSelectCol && isCellSelected(rowIndex, colIndex);

                        return (
                          <TableCell
                            key={cell.id}
                            id={`cell-${tableId}-${rowIndex}-${colIndex}`}
                            className={[
                              "relative border-r border-border p-0 transition-colors",
                              isEditing ? "ring-1 ring-primary ring-inset z-10" : "",
                              selected && !isEditing ? "bg-blue-500/20 ring-1 ring-inset ring-blue-400" : "",
                              !selected && !isEditing ? "focus-within:ring-1 focus-within:ring-primary focus-within:ring-inset" : "",
                            ].join(" ")}
                            tabIndex={isEditing && !isDropdown ? -1 : 0}
                            data-row-index={rowIndex}
                            data-col-index={colIndex}
                            onKeyDown={(e) => handleKeyDown(e, rowIndex, colIndex)}
                            onMouseDown={(e) => handleCellMouseDown(e, rowIndex, colIndex, isSelectCol)}
                            onMouseEnter={() => handleCellMouseEnter(rowIndex, colIndex, isSelectCol)}
                            onContextMenu={(e) => {
                              e.preventDefault();
                              const inSelectionRange =
                                (selectionRange &&
                                  rowIndex >= selectionRange.minRow &&
                                  rowIndex <= selectionRange.maxRow &&
                                  colIndex >= selectionRange.minCol &&
                                  colIndex <= selectionRange.maxCol) ||
                                multiSelections.some(
                                  (range) =>
                                    rowIndex >= range.minRow && rowIndex <= range.maxRow && colIndex >= range.minCol && colIndex <= range.maxCol
                                );

                              if (!inSelectionRange) {
                                setMultiSelections([]);
                                setSelectionAnchor({ rowIndex, colIndex });
                                setSelectionFocus({ rowIndex, colIndex });
                                focusCell(rowIndex, colIndex);
                              }

                              setContextMenu({ x: e.clientX, y: e.clientY, rowIndex, colIndex });
                            }}
                            onFocus={() => {
                              if (!isDragging.current && !editingCell && !isKeyboardNavigating.current) {
                                const inSelectionRange =
                                  (selectionRange &&
                                    rowIndex >= selectionRange.minRow &&
                                    rowIndex <= selectionRange.maxRow &&
                                    colIndex >= selectionRange.minCol &&
                                    colIndex <= selectionRange.maxCol) ||
                                  multiSelections.some(
                                    (range) =>
                                      rowIndex >= range.minRow && rowIndex <= range.maxRow && colIndex >= range.minCol && colIndex <= range.maxCol
                                  );

                                if (!inSelectionRange) {
                                  setMultiSelections([]);
                                  setSelectionAnchor({ rowIndex, colIndex });
                                  setSelectionFocus({ rowIndex, colIndex });
                                }
                              }
                            }}
                          >
                            {isEditing && (isDropdown || cell.column.id === "date") ? (
                              renderCellEditor(cell.column.id, rowIndex, colIndex)
                            ) : (
                              <>
                                <div
                                  className={isSelectCol ? "absolute inset-0 flex items-center justify-center" : `min-h-[40px] whitespace-pre-wrap px-2 py-2 cursor-default select-none ${isEditing ? "opacity-0" : ""}`}
                                  onDoubleClick={() => {
                                    if (!isSelectCol) startEditing(rowIndex, colIndex);
                                  }}
                                  onPointerDown={isSelectCol ? (e) => {
                                    checkboxShiftRef.current = e.shiftKey;
                                  } : undefined}
                                >
                                  {isSelectCol ? (
                                    <div className="group/row-select flex h-full w-full items-center justify-center relative">
                                      <span className={`text-[11px] text-muted-foreground tabular-nums transition-opacity ${row.getIsSelected() ? "opacity-0" : "group-hover/row-select:opacity-0"}`}>
                                        {rowIndex + 1}
                                      </span>
                                      <div className={`absolute inset-0 flex items-center justify-center transition-opacity ${row.getIsSelected() ? "opacity-100" : "opacity-0 group-hover/row-select:opacity-100"}`}>
                                        <Checkbox
                                          checked={row.getIsSelected()}
                                          onCheckedChange={(value) => handleCheckboxClick(rowIndex, !!value)}
                                          aria-label="Select row"
                                        />
                                      </div>
                                    </div>
                                  ) : (
                                    flexRender(cell.column.columnDef.cell, cell.getContext())
                                  )}
                                </div>
                                {isEditing && (
                                  <FloatingEditor
                                    initialValue={editValue}
                                    targetCellId={`cell-${tableId}-${rowIndex}-${colIndex}`}
                                    onSave={(val) => saveEdit(rowIndex, colIndex, val)}
                                    onCancel={() => cancelEdit(rowIndex, colIndex)}
                                    onNextRow={(val) => saveAndMoveDown(rowIndex, colIndex, val)}
                                    onNextCol={(val) => saveAndMoveRight(rowIndex, colIndex, val)}
                                  />
                                )}
                              </>
                            )}
                          </TableCell>
                        );
                      })}
                    </TableRow>
                  );
                })}
                      {paddingBottom > 0 && (
                        <tr><td colSpan={columns.length} style={{ height: paddingBottom, padding: 0, border: "none" }} /></tr>
                      )}
                    </>
                  );
                })()}
              </>
            ) : (
              <TableRow>
                <TableCell colSpan={columns.length} className="h-24 text-center text-muted-foreground">
                  {emptyMessage}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </div>

      {/* Floating Status Bar (like Google Sheets) */}
      {selectionStats && (
        <SelectionStatusBar stats={selectionStats} mode={statMode} onModeChange={setStatMode} />
      )}
      <SpreadsheetContextMenu
        contextMenu={contextMenu}
        onClose={() => setContextMenu(null)}
        columns={columns}
        setTableData={setTableData}
        table={table}
        selectionRange={selectionRange}
        multiSelections={multiSelections}
        onDataChange={reportChange}
        handleCopyAction={handleCopyAction}
        handlePasteAction={handlePasteAction}
        onAutoMapRows={
          onAutoMapRows
            ? (indices, useAI) =>
                // Context menu indices are displayed-row indices; the parent
                // expects indices into its own (unfiltered) data array.
                onAutoMapRows(
                  indices.map((i) => table.getRowModel().rows[i]?.index ?? i),
                  useAI,
                )
            : undefined
        }
      />
    </div>
  );
}
