import { z } from "zod";

/** Bentuk error semua endpoint: `{ error: string }`. */
export const errorResponseSchema = z.object({ error: z.string() });

/** Respons generik tanpa payload data. */
export const successResponseSchema = z.object({ success: z.literal(true) });

/** Path parameter `id` untuk route `/api/<resource>/[id]`. */
export const idParamsSchema = z.object({ id: z.string().min(1) });

/**
 * Timestamp Drizzle (`Date`) diserialisasi `NextResponse.json` sebagai string
 * ISO-8601, jadi kontrak JSON memakai `date-time`, bukan Date.
 */
export const timestampSchema = z.iso.datetime();

// ---------------------------------------------------------------------------
// Query params yang dipakai ulang oleh endpoint paginated
// ---------------------------------------------------------------------------

export const pageQuerySchema = z.coerce
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Nomor halaman (mulai dari 1).");

export const pageSizeQuerySchema = z.coerce
  .number()
  .int()
  .min(1)
  .optional()
  .describe("Jumlah item per halaman.");

export const searchQuerySchema = z
  .string()
  .optional()
  .describe("Filter teks (case-insensitive, substring).");

export const sortOrderQuerySchema = z
  .enum(["asc", "desc"])
  .optional()
  .describe("Arah pengurutan.");

/** Flag query string `all`/`raw`/`paginated`; hanya "true" yang mengaktifkan. */
export const flagQuerySchema = z
  .enum(["true", "false"])
  .optional()
  .describe('"true" mengaktifkan mode ini.');

// ---------------------------------------------------------------------------
// Tipe bantu untuk menjaga schema respons tetap selaras dengan tipe service/DB
// ---------------------------------------------------------------------------

type Serialize<T> = T extends Date ? string : T;

/**
 * Bentuk JSON dari tipe service/DB: `Date` menjadi string, properti opsional
 * dipetakan ke `T | undefined` seperti output Zod. Dipakai dengan
 * `satisfies z.ZodType<Serialized<T>>` agar perubahan tipe di service memicu
 * type-check pada schema dokumentasi.
 */
export type Serialized<T> = {
  [K in keyof T]: undefined extends T[K]
    ? Serialize<T[K]> | undefined
    : Serialize<T[K]>;
};
