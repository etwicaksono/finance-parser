import { NextRequest } from "next/server";
import {
  updateKeywordCleaningRule,
  deleteKeywordCleaningRule,
} from "@/services/keyword-cleaning-rules";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { updateKeywordCleaningRuleBodySchema } from "@/lib/api/schemas/keyword-cleaning-rules";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(
    request,
    updateKeywordCleaningRuleBodySchema
  );
  if (!body.ok) return body.response;
  return fromAction(await updateKeywordCleaningRule(id, body.data.value));
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  return fromAction(await deleteKeywordCleaningRule(id));
}
