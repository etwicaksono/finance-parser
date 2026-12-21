import { NextRequest } from "next/server";
import { updateLabel, deleteLabel } from "@/services/labels";
import { isApiAuthorized } from "@/lib/api/auth";
import { compact, fail, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { updateLabelBodySchema } from "@/lib/api/schemas/labels";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(request, updateLabelBodySchema);
  if (!body.ok) return body.response;
  const { textColor, bgColor } = body.data;
  const hasColors = textColor !== undefined || bgColor !== undefined;
  const colors = hasColors
    ? compact({
        textColor: textColor as string | undefined,
        bgColor: bgColor as string | undefined,
      })
    : undefined;
  return fromAction(await updateLabel(id, body.data.name, colors));
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const result = await deleteLabel(id);
  if ("error" in result) return fail(result.error);
  if (!result.data) return fail("Label not found", 404);
  return fromAction(result);
}
