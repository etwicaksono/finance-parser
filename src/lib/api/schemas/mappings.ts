import { z } from "zod";
import type { MappingWithLabels } from "@/services/mappings";
import {
  Serialized,
  flagQuerySchema,
  pageQuerySchema,
  searchQuerySchema,
  sortOrderQuerySchema,
  timestampSchema,
} from "@/lib/api/schemas/common";

export const KEYWORD_ERROR = "Keyword is required";

/** Baris mapping tanpa label; dipakai response DELETE. */
const mappingRowSchema = z.object({
  id: z.string(),
  keyword: z.string(),
  categoryId: z.string().nullable(),
  usageCount: z.number().int(),
  createdBy: z.string(),
  updatedBy: z.string(),
  createdAt: timestampSchema,
  updatedAt: timestampSchema,
});

/**
 * Baris mapping plus id label yang menempel; dipakai response GET/POST/PATCH/PUT.
 * Anotasi tipe sekaligus memeriksa field dasar `mappingRowSchema`.
 */
export const mappingWithLabelsSchema: z.ZodType<Serialized<MappingWithLabels>> =
  mappingRowSchema
    .extend({ labelIds: z.array(z.string()) })
    .describe("Mapping kata kunci beserta id label yang menempel.");

/** Response DELETE mengembalikan baris mapping tanpa `labelIds`. */
export const mappingRowResponseSchema = z.object({ data: mappingRowSchema });

// ---------------------------------------------------------------------------
// GET /api/mappings
// ---------------------------------------------------------------------------

export const listMappingsQuerySchema = z.object({
  all: flagQuerySchema.describe(
    '"true" mengembalikan semua mapping tanpa pagination.'
  ),
  page: pageQuerySchema.describe("Default: 1."),
  search: searchQuerySchema,
  categoryId: z
    .string()
    .optional()
    .describe('Filter id kategori; "all" berarti tanpa filter.'),
  sortBy: z
    .enum(["keyword", "usageCount", "updatedAt"])
    .optional()
    .describe("Default: keyword."),
  sortOrder: sortOrderQuerySchema.describe("Default: asc."),
});

export const allMappingsResponseSchema = z.object({
  data: z.array(mappingWithLabelsSchema),
});

/** `pageSize` selalu 100 (tidak bisa diubah lewat query). */
export const mappingsPageResponseSchema = z.object({
  data: z.array(mappingWithLabelsSchema),
  total: z.number().int(),
  page: z.number().int(),
  pageSize: z.literal(100),
});

// ---------------------------------------------------------------------------
// POST /api/mappings, PATCH /api/mappings/{id}
// ---------------------------------------------------------------------------

/**
 * `categoryId` non-string diproses sebagai `null`. Kehadiran key `labelIds`
 * bersifat semantik: ada key = ganti label, tanpa key = label lama dipertahankan.
 */
export const createMappingBodySchema = z.object({
  keyword: z.string({ error: KEYWORD_ERROR }),
  categoryId: z
    .string()
    .nullable()
    .optional()
    .describe("Kategori mapping; null/tidak ada = tanpa kategori."),
  createdBy: z.string().optional().describe('Default: "user".'),
  labelIds: z
    .array(z.string())
    .optional()
    .describe(
      "Hadir = ganti set label mapping dengan daftar ini (array kosong menghapus semua label)."
    ),
});

export const updateMappingBodySchema = z.object({
  keyword: z.string({ error: KEYWORD_ERROR }),
  categoryId: z
    .string()
    .nullable()
    .optional()
    .describe(
      "null = lepas kategori; tidak dikirim = kategori lama dipertahankan."
    ),
  labelIds: z
    .array(z.string())
    .optional()
    .describe(
      "Hadir = ganti set label mapping; tidak dikirim = label lama dipertahankan."
    ),
});

// ---------------------------------------------------------------------------
// POST /api/mappings/batch, POST /api/mappings/cleanup
// ---------------------------------------------------------------------------

export const MAPPINGS_ERROR =
  "mappings must be an array of { keyword, categoryId }";

export const batchMappingItemSchema = z.object(
  {
    keyword: z.string({ error: MAPPINGS_ERROR }),
    categoryId: z.string({ error: MAPPINGS_ERROR }),
  },
  { error: MAPPINGS_ERROR }
);

export const batchAddMappingsBodySchema = z.object({
  mappings: z.array(batchMappingItemSchema, { error: MAPPINGS_ERROR }),
  createdBy: z.string().optional().describe('Default: "user".'),
});

/** Tabel kosong → `{ count: 0 }`; selain itu ringkasan pembersihan. */
export const cleanupMappingsResponseSchema = z.union([
  z.object({ count: z.literal(0) }),
  z.object({
    success: z.literal(true),
    count: z.number().int(),
    deleted: z.number().int(),
  }),
]);

// ---------------------------------------------------------------------------
// PUT /api/mappings/labels, PUT /api/mappings/{id}/labels
// ---------------------------------------------------------------------------

export const LABELS_BY_KEYWORD_ERROR =
  "keyword (string) and labelIds (array) are required";

export const upsertMappingLabelsBodySchema = z.object(
  {
    keyword: z.string({ error: LABELS_BY_KEYWORD_ERROR }),
    labelIds: z.array(z.string(), { error: LABELS_BY_KEYWORD_ERROR }),
    createdBy: z.string().optional().describe('Default: "user".'),
  },
  { error: LABELS_BY_KEYWORD_ERROR }
);

export const LABEL_IDS_ERROR = "labelIds must be an array";

export const replaceMappingLabelsBodySchema = z.object(
  {
    labelIds: z.array(z.string(), { error: LABEL_IDS_ERROR }),
    updatedBy: z.string().optional().describe('Default: "user".'),
  },
  { error: LABEL_IDS_ERROR }
);

export const mappingResponseSchema = z.object({
  data: mappingWithLabelsSchema,
});
