import { NextRequest } from "next/server";
import { updateMapping, deleteMapping } from "@/services/mappings";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { updateMappingBodySchema } from "@/lib/api/schemas/mappings";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(request, updateMappingBodySchema);
  if (!body.ok) return body.response;
  return fromAction(
    await updateMapping(
      id,
      body.data.keyword,
      body.data.categoryId,
      body.data.labelIds
    )
  );
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const result = await deleteMapping(id);
  if ("error" in result) return fail(result.error);
  if (!result.data) return fail("Mapping not found", 404);
  return fromAction(result);
}
