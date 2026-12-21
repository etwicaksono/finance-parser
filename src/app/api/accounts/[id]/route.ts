import { NextRequest } from "next/server";
import { updateAccount, deleteAccount } from "@/services/accounts";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { createAccountBodySchema } from "@/lib/api/schemas/accounts";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(request, createAccountBodySchema);
  if (!body.ok) return body.response;
  return fromAction(await updateAccount(id, body.data.name));
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const result = await deleteAccount(id);
  if ("error" in result) return fail(result.error);
  if (!result.data) return fail("Account not found", 404);
  return fromAction(result);
}
