import { z } from "zod";
import type { AiClassificationResult } from "@/features/categorization/taxonomy";
import { Serialized } from "@/lib/api/schemas/common";
import { aiConfigSchema } from "@/lib/api/schemas/ai-settings";

export const ITEM_ERROR = "item is required";
export const ITEMS_ERROR = "items must be an array of strings";

/** Hasil klasifikasi AI (lihat AiClassificationResult di src/features/categorization/taxonomy.ts). */
export const aiClassificationResultSchema: z.ZodType<
  Serialized<AiClassificationResult>
> = z
  .object({
    transaction: z.string(),
    type: z.enum(["income", "expense"]),
    parent_category: z.string(),
    category: z.string(),
    confidence: z.number(),
    reasoning: z.string(),
    normalized_item_name: z.string(),
  })
  .describe("Hasil klasifikasi AI untuk satu item transaksi.");

export const classifyBodySchema = z.object(
  {
    item: z.string({ error: ITEM_ERROR }),
    aiConfig: aiConfigSchema,
  },
  { error: ITEM_ERROR }
);

export const classifyResponseSchema = z.object({
  data: aiClassificationResultSchema,
});

export const batchClassifyBodySchema = z.object({
  items: z.array(z.string({ error: ITEMS_ERROR }), { error: ITEMS_ERROR }),
  aiConfig: aiConfigSchema,
});

/** Key = item unik dalam huruf kecil tanpa spasi tepi; item yang gagal tidak disertakan. */
export const batchClassifyResponseSchema = z.object({
  data: z.record(z.string(), aiClassificationResultSchema),
});
