import { z } from "zod";
import type { labels } from "@/db/schema";
import { Serialized, timestampSchema } from "@/lib/api/schemas/common";

export type LabelRow = typeof labels.$inferSelect;

/**
 * Warna chip label. String kosong dan `null` sama-sama berarti "tanpa warna
 * kustom"; format hex divalidasi service (`#rgb`, `#rrggbb`, dengan/tanpa `#`).
 */
const labelColorSchema = z
  .string()
  .nullable()
  .optional()
  .describe("Warna hex opsional, mis. #3b82f6. Kosong/null = warna bawaan.");

export const labelRowSchema: z.ZodType<Serialized<LabelRow>> = z
  .object({
    id: z.string(),
    name: z.string(),
    textColor: z.string().nullable(),
    bgColor: z.string().nullable(),
    createdAt: timestampSchema,
  })
  .describe("Baris tabel label.");

export const labelListResponseSchema = z.object({
  data: z.array(labelRowSchema),
});

export const labelResponseSchema = z.object({ data: labelRowSchema });

export const createLabelBodySchema = z.object(
  {
    name: z.string({ error: "Label name is required" }),
    textColor: labelColorSchema,
    bgColor: labelColorSchema,
  },
  { error: "Label name is required" }
);

export const updateLabelBodySchema = z.object(
  {
    name: z.string({ error: "Label ID and name are required" }),
    textColor: labelColorSchema.describe(
      "Jika tidak dikirim, warna teks lama dipertahankan."
    ),
    bgColor: labelColorSchema.describe(
      "Jika tidak dikirim, warna latar lama dipertahankan."
    ),
  },
  { error: "Label ID and name are required" }
);
