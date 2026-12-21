import { NextResponse } from "next/server";

export function ok(data: unknown, status = 200) {
  return NextResponse.json(data, { status });
}

export function fail(error: string, status = 400) {
  return NextResponse.json({ error }, { status });
}

export function unauthorized() {
  return fail("Unauthorized", 401);
}

/** Maps a server-action style result ({ data } | { error }) to a JSON response. */
export function fromAction(result: Record<string, unknown>) {
  if (typeof result.error === "string") return fail(result.error);
  return NextResponse.json(result);
}

/** Strips undefined properties so option objects satisfy exactOptionalPropertyTypes. */
export function compact<T extends Record<string, unknown>>(obj: T) {
  return Object.fromEntries(
    Object.entries(obj).filter(([, value]) => value !== undefined)
  ) as { [K in keyof T]: Exclude<T[K], undefined> };
}

export async function readJson(
  request: Request
): Promise<Record<string, unknown> | null> {
  try {
    return (await request.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}
