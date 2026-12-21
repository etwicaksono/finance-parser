import { NextRequest } from "next/server";
import {
  updateContraKeyword,
  deleteContraKeyword,
} from "@/services/contra-keywords";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { contraKeywordBodySchema } from "@/lib/api/schemas/contra-keywords";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(request, contraKeywordBodySchema);
  if (!body.ok) return body.response;
  return fromAction(await updateContraKeyword(id, body.data.keyword));
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  return fromAction(await deleteContraKeyword(id));
}
