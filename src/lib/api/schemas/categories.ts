import { z } from "zod";
import type { categories } from "@/db/schema";
import { Serialized, timestampSchema } from "@/lib/api/schemas/common";

export type CategoryRow = typeof categories.$inferSelect;

export const CATEGORY_NAME_ERROR = "Category name is required";
export const CATEGORY_SIGN_ERROR =
  "Category sign type must be income, expense, or both";

export const categorySignSchema = z.enum(["income", "expense", "both"]);

export const categoryRowSchema: z.ZodType<Serialized<CategoryRow>> = z
  .object({
    id: z.string(),
    name: z.string(),
    signType: categorySignSchema,
    createdAt: timestampSchema,
  })
  .describe("Baris tabel kategori.");

export const categoryListResponseSchema = z.object({
  data: z.array(categoryRowSchema),
});

export const categoryResponseSchema = z.object({ data: categoryRowSchema });

export const createCategoryBodySchema = z.object({
  name: z.string({ error: CATEGORY_NAME_ERROR }),
  signType: z
    .enum(["income", "expense", "both"], { error: CATEGORY_SIGN_ERROR })
    .optional()
    .describe("Default: expense."),
});

export const updateCategoryBodySchema = z.object({
  name: z.string({ error: "Category ID and name are required" }),
  signType: z
    .enum(["income", "expense", "both"], { error: CATEGORY_SIGN_ERROR })
    .optional()
    .describe("Jika tidak dikirim, signType lama dipertahankan."),
});
