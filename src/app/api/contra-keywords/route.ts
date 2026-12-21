import { NextRequest } from "next/server";
import {
  getContraKeywords,
  getContraKeywordsPaginated,
  addContraKeyword,
} from "@/services/contra-keywords";
import { isApiAuthorized } from "@/lib/api/auth";
import { compact, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody, parseQuery } from "@/lib/api/validation";
import {
  contraKeywordBodySchema,
  listContraKeywordsQuerySchema,
} from "@/lib/api/schemas/contra-keywords";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const sp = request.nextUrl.searchParams;
  const wantsPagination =
    sp.has("page") ||
    sp.has("pageSize") ||
    sp.has("search") ||
    sp.get("paginated") === "true";

  if (!wantsPagination) {
    return fromAction(await getContraKeywords());
  }

  const query = parseQuery(sp, listContraKeywordsQuerySchema);
  if (!query.ok) return query.response;
  return fromAction(await getContraKeywordsPaginated(compact(query.data)));
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, contraKeywordBodySchema);
  if (!body.ok) return body.response;
  return fromAction(await addContraKeyword(body.data.keyword));
}
