import { z } from "zod";
import type { keywordCleaningRules } from "@/db/schema";
import {
  Serialized,
  flagQuerySchema,
  pageQuerySchema,
  pageSizeQuerySchema,
  searchQuerySchema,
  sortOrderQuerySchema,
  timestampSchema,
} from "@/lib/api/schemas/common";

export type KeywordCleaningRuleRow = typeof keywordCleaningRules.$inferSelect;

export const KEYWORD_CLEANING_TYPE_ERROR =
  "type must be quantity_unit or discount_prefix";

const keywordCleaningRuleTypes = ["quantity_unit", "discount_prefix"] as const;

export const keywordCleaningRuleTypeSchema = z.enum(keywordCleaningRuleTypes);

export const keywordCleaningRuleRowSchema: z.ZodType<
  Serialized<KeywordCleaningRuleRow>
> = z
  .object({
    id: z.string(),
    type: keywordCleaningRuleTypeSchema,
    value: z.string(),
    createdAt: timestampSchema,
  })
  .describe("Baris tabel aturan pembersih kata kunci.");

/** Mode default: nilai aturan dikelompokkan menurut tipenya. */
export const keywordCleaningRulesResponseSchema = z.object({
  data: z.object({
    quantityUnits: z.array(z.string()),
    discountPrefixes: z.array(z.string()),
  }),
});

/** Mode raw (`?raw=true`): daftar baris mentah dengan pagination. */
export const keywordCleaningRuleListResponseSchema = z.object({
  data: z.array(keywordCleaningRuleRowSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});

export const keywordCleaningRuleResponseSchema = z.object({
  data: keywordCleaningRuleRowSchema,
});

export const listKeywordCleaningRulesQuerySchema = z.object({
  raw: flagQuerySchema.describe(
    '"true" mengembalikan baris mentah dengan pagination.'
  ),
  page: pageQuerySchema,
  pageSize: pageSizeQuerySchema.describe("Default: 10."),
  search: searchQuerySchema,
  sortBy: z.enum(["value", "createdAt"]).optional().describe("Default: value."),
  sortOrder: sortOrderQuerySchema.describe("Default: asc."),
  type: keywordCleaningRuleTypeSchema
    .optional()
    .describe("Filter menurut tipe aturan."),
});

export const createKeywordCleaningRuleBodySchema = z.object({
  type: z.enum(keywordCleaningRuleTypes, {
    // Input bukan string mempertahankan pesan lama; nilai di luar enum punya
    // pesan sendiri seperti validasi manual sebelumnya.
    error: (issue) =>
      typeof issue.input === "string"
        ? KEYWORD_CLEANING_TYPE_ERROR
        : "type and value are required",
  }),
  value: z.string({ error: "type and value are required" }),
});

export const updateKeywordCleaningRuleBodySchema = z.object(
  { value: z.string({ error: "Value is required" }) },
  { error: "Value is required" }
);
