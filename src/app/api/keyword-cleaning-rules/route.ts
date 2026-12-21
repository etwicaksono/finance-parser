import { NextRequest } from "next/server";
import {
  getKeywordCleaningRules,
  getKeywordCleaningRulesRaw,
  addKeywordCleaningRule,
} from "@/services/keyword-cleaning-rules";
import { isApiAuthorized } from "@/lib/api/auth";
import { compact, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody, parseQuery } from "@/lib/api/validation";
import {
  createKeywordCleaningRuleBodySchema,
  listKeywordCleaningRulesQuerySchema,
} from "@/lib/api/schemas/keyword-cleaning-rules";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const sp = request.nextUrl.searchParams;

  if (sp.get("raw") === "true") {
    const query = parseQuery(sp, listKeywordCleaningRulesQuerySchema);
    if (!query.ok) return query.response;
    return fromAction(await getKeywordCleaningRulesRaw(compact(query.data)));
  }

  return fromAction(await getKeywordCleaningRules());
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(
    request,
    createKeywordCleaningRuleBodySchema
  );
  if (!body.ok) return body.response;
  return fromAction(
    await addKeywordCleaningRule(body.data.type, body.data.value)
  );
}
