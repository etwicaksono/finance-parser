import { NextResponse } from "next/server";
import type { z } from "zod";
import { fail, readJson } from "@/lib/api/utils";

export type ParseResult<T> =
  | { ok: true; data: T }
  | { ok: false; response: NextResponse };

/** Pesan issue Zod pertama, dipakai sebagai `{ error }` respons 400. */
function firstIssueMessage(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Invalid request";
}

/**
 * Membaca body JSON request lalu memvalidasinya dengan `schema`.
 *
 * Body yang bukan JSON (termasuk kosong) di-parse sebagai `null`, sehingga
 * pesan 400-nya diambil dari error object-level schema — sama seperti guard
 * manual `if (!body)` sebelumnya.
 */
export async function parseJsonBody<S extends z.ZodType>(
  request: Request,
  schema: S
): Promise<ParseResult<z.output<S>>> {
  const body = await readJson(request);
  const result = schema.safeParse(body);
  if (!result.success) {
    return { ok: false, response: fail(firstIssueMessage(result.error)) };
  }
  return { ok: true, data: result.data };
}

/**
 * Mengubah `URLSearchParams` menjadi objek (nilai ganda: yang terakhir menang,
 * sama seperti `searchParams.get`) lalu memvalidasinya dengan `schema`.
 * Nilai numerik dikonversi lewat `z.coerce.number()` di schema.
 */
export function parseQuery<S extends z.ZodType>(
  searchParams: URLSearchParams,
  schema: S
): ParseResult<z.output<S>> {
  const raw: Record<string, string> = {};
  searchParams.forEach((value, key) => {
    raw[key] = value;
  });
  const result = schema.safeParse(raw);
  if (!result.success) {
    return { ok: false, response: fail(firstIssueMessage(result.error)) };
  }
  return { ok: true, data: result.data };
}
