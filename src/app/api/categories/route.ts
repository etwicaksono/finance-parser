import { NextRequest } from "next/server";
import { getCategories, addCategory } from "@/services/categories";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { createCategoryBodySchema } from "@/lib/api/schemas/categories";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  return fromAction(await getCategories());
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, createCategoryBodySchema);
  if (!body.ok) return body.response;
  return fromAction(await addCategory(body.data.name, body.data.signType));
}
