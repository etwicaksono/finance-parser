import { NextRequest } from "next/server";
import { updateCategory, deleteCategory } from "@/services/categories";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { updateCategoryBodySchema } from "@/lib/api/schemas/categories";

type Params = { params: Promise<{ id: string }> };

export async function PATCH(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(request, updateCategoryBodySchema);
  if (!body.ok) return body.response;
  return fromAction(
    await updateCategory(id, body.data.name, body.data.signType)
  );
}

export async function DELETE(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const result = await deleteCategory(id);
  if ("error" in result) return fail(result.error);
  if (!result.data) return fail("Category not found", 404);
  return fromAction(result);
}
