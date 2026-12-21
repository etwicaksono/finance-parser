"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import {
  getContraKeywords,
  getContraKeywordsPaginated,
  addContraKeyword,
  deleteContraKeyword,
  updateContraKeyword,
  seedDefaultContraKeywords,
} from "@/lib/api/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Trash2, Plus, Loader2, Search, ArrowUpDown, ArrowUp, ArrowDown, X, ChevronLeft, ChevronRight } from "lucide-react";
import { toast } from "sonner";

type ContraKeyword = {
  id: string;
  keyword: string;
  createdAt: Date;
};

type SortBy = "keyword" | "createdAt";
type SortOrder = "asc" | "desc";

export function ContraKeywordsTab() {
  const [keywords, setKeywords] = useState<ContraKeyword[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [sortBy, setSortBy] = useState<SortBy>("keyword");
  const [sortOrder, setSortOrder] = useState<SortOrder>("asc");
  const [isLoading, setIsLoading] = useState(false);
  const [isReady, setIsReady] = useState(false);
  const [newKeyword, setNewKeyword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const handleSearchChange = (value: string) => {
    setSearch(value);
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    debounceTimer.current = setTimeout(() => {
      setDebouncedSearch(value);
      setPage(1);
    }, 400);
  };

  const fetchKeywords = useCallback(async () => {
    setIsLoading(true);
    const result = await getContraKeywordsPaginated({
      page,
      search: debouncedSearch,
      sortBy,
      sortOrder,
    });
    if (result.error) {
      toast.error(result.error);
    } else {
      setKeywords((result.data ?? []) as ContraKeyword[]);
      setTotal(result.total ?? 0);
      setPageSize(result.pageSize ?? 10);
    }
    setIsLoading(false);
  }, [page, debouncedSearch, sortBy, sortOrder]);

  // Initial load + seed check
  useEffect(() => {
    const init = async () => {
      const { data } = await getContraKeywords();
      if (!data || data.length === 0) {
        await seedDefaultContraKeywords();
      }
      setIsReady(true);
    };
    init();
  }, []);

  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, sortBy, sortOrder]);

  useEffect(() => {
    if (isReady) fetchKeywords();
  }, [fetchKeywords, isReady]);

  const totalPages = Math.ceil(total / pageSize);

  const handleSort = (column: SortBy) => {
    if (sortBy === column) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortBy(column);
      setSortOrder("asc");
    }
  };

  const renderSortIcon = (column: SortBy) => {
    if (sortBy !== column)
      return <ArrowUpDown className="ml-1 h-3 w-3 inline text-muted-foreground/50" />;
    return sortOrder === "asc" ? (
      <ArrowUp className="ml-1 h-3 w-3 inline" />
    ) : (
      <ArrowDown className="ml-1 h-3 w-3 inline" />
    );
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyword.trim()) return;
    setIsSubmitting(true);
    const result = await addContraKeyword(newKeyword);
    if (result.error) {
      toast.error(result.error);
    } else {
      setNewKeyword("");
      fetchKeywords();
    }
    setIsSubmitting(false);
  };

  const handleDelete = async (id: string) => {
    const result = await deleteContraKeyword(id);
    if (result.error) {
      toast.error(result.error);
    } else {
      fetchKeywords();
    }
  };

  const handleUpdate = async (id: string, keyword: string) => {
    const result = await updateContraKeyword(id, keyword);
    if (result.error) {
      toast.error(result.error);
      fetchKeywords();
    }
  };

  if (!isReady) {
    return (
      <div className="flex justify-center items-center h-64">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-medium">Contra Keywords</h3>
        <p className="text-sm text-muted-foreground mt-1">
          Manage keywords that represent discounts, vouchers, or refunds. Items containing these keywords will bypass the automatic negative sign conversion in expense categories, allowing them to accurately reduce your total expenses.
        </p>
      </div>

      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div className="relative w-full sm:w-72">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
          <Input
            type="search"
            placeholder="Search keywords..."
            className="pl-8 pr-8"
            value={search}
            onChange={(e) => handleSearchChange(e.target.value)}
          />
          {search && (
            <button
              className="absolute right-2.5 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground hover:text-foreground focus:outline-none flex items-center justify-center"
              onClick={() => handleSearchChange("")}
              aria-label="Clear search"
            >
              <X className="h-3 w-3" />
            </button>
          )}
        </div>
        <form onSubmit={handleAdd} className="flex gap-2 w-full sm:w-auto">
          <Input
            placeholder="New keyword (e.g. diskon)"
            value={newKeyword}
            onChange={(e) => setNewKeyword(e.target.value)}
            className="w-full sm:w-64"
          />
          <Button type="submit" disabled={isSubmitting || !newKeyword.trim()}>
            {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
            Add
          </Button>
        </form>
      </div>

      <div className="rounded-md border">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left border-collapse">
            <thead className="text-xs text-muted-foreground uppercase bg-muted sticky top-0 z-10">
              <tr>
                <th className="px-4 py-2.5 font-medium w-12 text-center">#</th>
                <th
                  className="px-4 py-2.5 font-medium cursor-pointer hover:bg-muted-foreground/10 select-none"
                  onClick={() => handleSort("keyword")}
                >
                  Keyword {renderSortIcon("keyword")}
                </th>
                <th
                  className="px-4 py-2.5 font-medium cursor-pointer hover:bg-muted-foreground/10 select-none w-40"
                  onClick={() => handleSort("createdAt")}
                >
                  Added Date {renderSortIcon("createdAt")}
                </th>
                <th className="px-4 py-2.5 font-medium text-center w-16">Del</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center">
                    <Loader2 className="h-5 w-5 animate-spin text-muted-foreground mx-auto" />
                  </td>
                </tr>
              ) : keywords.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">
                    {debouncedSearch ? `No keywords found for "${debouncedSearch}"` : "No keywords found."}
                  </td>
                </tr>
              ) : (
                keywords.map((k, index) => (
                  <tr key={k.id} className="hover:bg-muted/30 group">
                    <td className="px-4 py-1 text-center text-muted-foreground text-xs">
                      {(page - 1) * pageSize + index + 1}
                    </td>
                    <td className="px-4 py-1">
                      <Input
                        defaultValue={k.keyword}
                        key={k.keyword}
                        className="h-7 border-transparent hover:border-input focus:border-input bg-transparent text-sm"
                        onBlur={(e) => {
                          if (e.target.value !== k.keyword) {
                            handleUpdate(k.id, e.target.value);
                          }
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") e.currentTarget.blur();
                        }}
                      />
                    </td>
                    <td className="px-4 py-1 text-xs text-muted-foreground">
                      {new Date(k.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-1 text-center">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-7 w-7 p-0 text-destructive opacity-0 group-hover:opacity-100 transition-opacity focus:opacity-100"
                        onClick={() => handleDelete(k.id)}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="flex items-center justify-between">
        <span className="text-xs text-muted-foreground">
          {isLoading ? "Loading..." : `${total} ${total === 1 ? "keyword" : "keywords"}`}
        </span>
        {totalPages > 1 && (
          <div className="flex items-center gap-1">
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2"
              disabled={page <= 1}
              onClick={() => setPage(p => p - 1)}
            >
              <ChevronLeft className="h-4 w-4" />
            </Button>
            <Button
              variant="outline"
              size="sm"
              className="h-7 px-2"
              disabled={page >= totalPages}
              onClick={() => setPage(p => p + 1)}
            >
              <ChevronRight className="h-4 w-4" />
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
