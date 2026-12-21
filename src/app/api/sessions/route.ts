import { NextRequest } from "next/server";
import {
  getSessions,
  getSessionsPaginated,
  createSession,
} from "@/services/sessions";
import { isApiAuthorized } from "@/lib/api/auth";
import { compact, fail, fromAction, ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody, parseQuery } from "@/lib/api/validation";
import {
  createSessionBodySchema,
  listSessionsQuerySchema,
} from "@/lib/api/schemas/sessions";
import type { SessionImage, TransactionRow } from "@/types";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const sp = request.nextUrl.searchParams;
  const wantsPagination =
    sp.has("page") ||
    sp.has("pageSize") ||
    sp.has("search") ||
    sp.get("paginated") === "true";

  if (!wantsPagination) {
    return ok({ data: await getSessions() });
  }

  const query = parseQuery(sp, listSessionsQuerySchema);
  if (!query.ok) return query.response;
  return fromAction(await getSessionsPaginated(compact(query.data)));
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, createSessionBodySchema);
  if (!body.ok) return body.response;
  const session = await createSession(
    body.data.name,
    (body.data.data as TransactionRow[] | undefined) ?? [],
    (body.data.images as (string | SessionImage)[] | undefined) ?? [],
    body.data.metadata ?? {}
  );
  if (!session) return fail("Failed to create session", 500);
  return ok(session, 201);
}
