import { z } from "zod";
import type { contraKeywords } from "@/db/schema";
import {
  Serialized,
  flagQuerySchema,
  pageQuerySchema,
  pageSizeQuerySchema,
  searchQuerySchema,
  sortOrderQuerySchema,
  timestampSchema,
} from "@/lib/api/schemas/common";

export type ContraKeywordRow = typeof contraKeywords.$inferSelect;

export const KEYWORD_ERROR = "Keyword is required";

export const contraKeywordRowSchema: z.ZodType<Serialized<ContraKeywordRow>> = z
  .object({
    id: z.string(),
    keyword: z.string(),
    createdAt: timestampSchema,
  })
  .describe("Baris tabel kata kunci kontra.");

/** Mode non-paginated (default): daftar lengkap diurutkan berdasarkan keyword. */
export const contraKeywordListResponseSchema = z.object({
  data: z.array(contraKeywordRowSchema),
});

/** Mode paginated (aktif bila ada query `page`, `pageSize`, `search`, atau `paginated=true`). */
export const contraKeywordPaginatedResponseSchema = z.object({
  data: z.array(contraKeywordRowSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});

export const contraKeywordResponseSchema = z.object({
  data: contraKeywordRowSchema,
});

export const listContraKeywordsQuerySchema = z.object({
  paginated: flagQuerySchema.describe(
    '"true" memaksa mode paginated tanpa parameter lain.'
  ),
  page: pageQuerySchema,
  pageSize: pageSizeQuerySchema.describe("Default: 10."),
  search: searchQuerySchema,
  sortBy: z
    .enum(["keyword", "createdAt"])
    .optional()
    .describe("Default: keyword."),
  sortOrder: sortOrderQuerySchema.describe("Default: asc."),
});

export const contraKeywordBodySchema = z.object(
  { keyword: z.string({ error: KEYWORD_ERROR }) },
  { error: KEYWORD_ERROR }
);
