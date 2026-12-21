import { NextRequest } from "next/server";
import {
  getSessionById,
  updateSession,
  updateSessionName,
  deleteSession,
} from "@/services/sessions";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { updateSessionBodySchema } from "@/lib/api/schemas/sessions";
import type { SessionImage, TransactionRow } from "@/types";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const session = await getSessionById(id);
  if (!session) return fail("Session not found", 404);
  return ok(session);
}

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(request, updateSessionBodySchema);
  if (!body.ok) return body.response;

  const { name, data, images, metadata } = body.data;
  const onlyName =
    name !== undefined &&
    data === undefined &&
    images === undefined &&
    metadata === undefined;
  if (onlyName) {
    const result = await updateSessionName(id, name);
    if ("error" in result) return fail(result.error);
    return ok(result);
  }

  const updates: Parameters<typeof updateSession>[1] = {};
  if (name !== undefined) updates.name = name;
  if (data !== undefined) updates.data = data as TransactionRow[];
  if (images !== undefined)
    updates.images = images as (string | SessionImage)[];
  if (metadata !== undefined) updates.metadata = metadata;

  const updated = await updateSession(id, updates);
  if (!updated) return fail("Session not found", 404);
  return ok(updated);
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const deleted = await deleteSession(id);
  if (!deleted) return fail("Session not found", 404);
  return ok({ success: true });
}
