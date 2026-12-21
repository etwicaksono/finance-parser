import { z } from "zod";
import type { sessions } from "@/db/schema";
import type { SuggestionMatch } from "@/features/suggestions/types";
import type { SessionImage, TransactionRow } from "@/types";
import {
  Serialized,
  flagQuerySchema,
  pageQuerySchema,
  pageSizeQuerySchema,
  searchQuerySchema,
  sortOrderQuerySchema,
  successResponseSchema,
  timestampSchema,
} from "@/lib/api/schemas/common";

export type SessionRow = typeof sessions.$inferSelect;

export const SESSION_NAME_ERROR = "Session name is required";
export const INVALID_JSON_BODY_ERROR = "Invalid JSON body";

// ---------------------------------------------------------------------------
// Tipe data yang disimpan di jsonb session
// ---------------------------------------------------------------------------

export const suggestionMatchSchema: z.ZodType<Serialized<SuggestionMatch>> = z
  .object({
    categoryId: z.string().nullable(),
    labelIds: z.array(z.string()),
    confidence: z.number(),
    source: z.enum(["exact", "alias", "fuzzy"]),
  })
  .describe("Saran kategori/label dari engine lokal saat baris dibuat.");

/** Baris transaksi (lihat `TransactionRow` di src/types/index.ts). */
export const transactionRowSchema: z.ZodType<Serialized<TransactionRow>> = z
  .object({
    id: z.string(),
    date: z.string().describe("YYYY-MM-DD."),
    item: z.string(),
    amount: z.number().nullable().describe("null = jumlah kosong/tidak valid."),
    categoryId: z.string().nullable(),
    accountId: z.string().nullable(),
    labelIds: z.array(z.string()),
    notes: z.string(),
    isDuplicate: z.boolean().optional(),
    isValid: z.boolean().optional(),
    isDateAmbiguous: z.boolean().optional(),
    suggestion: suggestionMatchSchema.optional(),
    aiType: z.enum(["income", "expense"]).optional(),
    aiConfidence: z.number().optional(),
    isCategoryManuallySet: z.boolean().optional(),
    isUnmappedItem: z.boolean().optional(),
    rawItemIds: z.array(z.string()).optional(),
    source: z.enum(["chat", "scan", "manual", "manual-input"]).optional(),
    receiptName: z.string().optional(),
  })
  .describe("Baris transaksi (lihat TransactionRow di src/types/index.ts).");

export const sessionImageSchema: z.ZodType<Serialized<SessionImage>> = z
  .object({
    id: z.string(),
    url: z.string(),
    name: z.string(),
    isParsed: z.boolean(),
  })
  .describe("Metadata gambar nota (lihat SessionImage di src/types/index.ts).");

/** Bentuk lama menyimpan gambar sebagai URL string; keduanya masih diterima. */
const sessionImagesSchema = z
  .array(z.union([z.string(), sessionImageSchema]))
  .describe("URL gambar (string) atau objek SessionImage.");

/** Metadata bebas bentuk objek (lihat SessionMetadata di src/types/index.ts). */
const sessionMetadataSchema = z
  .record(z.string(), z.unknown())
  .describe(
    "Objek bebas, mis. SessionMetadata (whatsappText, chatParseBatches, ...)."
  );

// ---------------------------------------------------------------------------
// Response
// ---------------------------------------------------------------------------

/** Baris lengkap tabel session; `data`, `images`, `metadata` adalah jsonb. */
export const sessionRowSchema: z.ZodType<Serialized<SessionRow>> = z
  .object({
    id: z.string(),
    name: z.string(),
    data: z.array(transactionRowSchema),
    images: sessionImagesSchema,
    metadata: sessionMetadataSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .describe("Baris tabel session.");

/** GET /api/sessions (non-paginated): ringkasan tanpa isi `data`. */
export const sessionListItemSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    images: sessionImagesSchema,
    metadata: sessionMetadataSchema,
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
  })
  .describe("Session tanpa isi transaksi (field `data` tidak disertakan).");

/** GET /api/sessions (paginated): ringkasan agregat per session. */
export const sessionSummaryItemSchema = z
  .object({
    id: z.string(),
    name: z.string(),
    createdAt: timestampSchema,
    updatedAt: timestampSchema,
    rowCount: z.number().int(),
    imageCount: z.number().int(),
    /**
     * Sumber baris (`elem->>'source'`); baris tanpa `source` menghasilkan
     * `null` di hasil `array_agg`.
     */
    sources: z.array(z.string().nullable()),
  })
  .describe("Ringkasan session untuk daftar riwayat.");

export const sessionListResponseSchema = z.object({
  data: z.array(sessionListItemSchema),
});

export const sessionPageResponseSchema = z.object({
  data: z.array(sessionSummaryItemSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.number().int(),
});

// ---------------------------------------------------------------------------
// Request
// ---------------------------------------------------------------------------

export const listSessionsQuerySchema = z.object({
  paginated: flagQuerySchema.describe(
    '"true" memaksa mode paginated tanpa parameter lain.'
  ),
  page: pageQuerySchema,
  pageSize: pageSizeQuerySchema.describe("Default: 10."),
  search: searchQuerySchema,
  sortBy: z
    .enum(["name", "createdAt", "updatedAt"])
    .optional()
    .describe("Default: updatedAt."),
  sortOrder: sortOrderQuerySchema.describe("Default: desc."),
});

/**
 * Input `data`, `images`, `metadata` sengaja longgar karena disimpan apa
 * adanya sebagai jsonb; bentuk isinya mengikuti schema response.
 */
export const createSessionBodySchema = z.object(
  {
    name: z.string({ error: SESSION_NAME_ERROR }),
    data: z.array(z.unknown()).optional().describe("Array TransactionRow."),
    images: z
      .array(z.unknown())
      .optional()
      .describe("Array URL string atau SessionImage."),
    metadata: z.record(z.string(), z.unknown()).optional(),
  },
  { error: SESSION_NAME_ERROR }
);

/**
 * Semua field opsional. Bila hanya `name` yang dikirim, response berupa
 * `{ success: true }`; bila ada `data`/`images`/`metadata`, response berupa
 * baris session yang diperbarui.
 */
export const updateSessionBodySchema = z.object(
  {
    name: z.string({ error: SESSION_NAME_ERROR }).optional(),
    data: z.array(z.unknown()).optional().describe("Array TransactionRow."),
    images: z
      .array(z.unknown())
      .optional()
      .describe("Array URL string atau SessionImage."),
    metadata: z.record(z.string(), z.unknown()).optional(),
  },
  { error: INVALID_JSON_BODY_ERROR }
);

/** PATCH /api/sessions/{id}: `{ success: true }` (rename) atau baris session. */
export const updateSessionResponseSchema = z.union([
  successResponseSchema,
  sessionRowSchema,
]);
