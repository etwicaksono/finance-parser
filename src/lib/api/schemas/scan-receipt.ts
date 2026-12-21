import { z } from "zod";
import { aiConfigSchema } from "@/lib/api/schemas/ai-settings";
import { transactionRowSchema } from "@/lib/api/schemas/sessions";

export const IMAGES_ERROR = "images must be an array of { base64, mimeType }";

const imageItemSchema = z.object(
  {
    id: z
      .string()
      .optional()
      .describe("Dipakai untuk mengisi `parsedIds` pada response."),
    name: z
      .string()
      .optional()
      .describe("Nama nota; disalin ke `receiptName` tiap baris."),
    base64: z.string({ error: IMAGES_ERROR }),
    mimeType: z.string({ error: IMAGES_ERROR }),
  },
  { error: IMAGES_ERROR }
);

export const scanReceiptBodySchema = z.object({
  images: z.array(imageItemSchema, { error: IMAGES_ERROR }),
  translateNames: z
    .boolean()
    .optional()
    .describe(
      "Terjemahkan singkatan nama barang menjadi nama lengkap. Default: false."
    ),
  aiConfig: aiConfigSchema,
});

export const scanReceiptResponseSchema = z.object({
  data: z.array(transactionRowSchema),
  parsedIds: z
    .array(z.string())
    .describe("Id gambar (field `id` pada request) yang berhasil dipindai."),
});
