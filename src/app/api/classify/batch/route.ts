import { NextRequest } from "next/server";
import { batchClassifyTransactions } from "@/services/classify";
import { isApiAuthorized } from "@/lib/api/auth";
import { ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { batchClassifyBodySchema } from "@/lib/api/schemas/classify";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, batchClassifyBodySchema);
  if (!body.ok) return body.response;
  const results = await batchClassifyTransactions(
    body.data.items,
    body.data.aiConfig
  );
  // Map serializes to {} in JSON; convert to a plain object keyed by item.
  return ok({ data: Object.fromEntries(results) });
}
