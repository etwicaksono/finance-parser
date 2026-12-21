import { NextRequest } from "next/server";
import { getMappings, getAllMappings, addMapping } from "@/services/mappings";
import { isApiAuthorized } from "@/lib/api/auth";
import { compact, fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody, parseQuery } from "@/lib/api/validation";
import {
  createMappingBodySchema,
  listMappingsQuerySchema,
} from "@/lib/api/schemas/mappings";

export async function GET(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const sp = request.nextUrl.searchParams;

  if (sp.get("all") === "true") {
    return fromAction(await getAllMappings());
  }

  const query = parseQuery(sp, listMappingsQuerySchema);
  if (!query.ok) return query.response;
  return fromAction(await getMappings(compact(query.data)));
}

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, createMappingBodySchema);
  if (!body.ok) return body.response;
  const categoryId =
    typeof body.data.categoryId === "string" ? body.data.categoryId : null;
  const createdBy =
    typeof body.data.createdBy === "string" ? body.data.createdBy : "user";
  const options =
    "labelIds" in body.data
      ? {
          labelIds: body.data.labelIds ?? [],
          createdBy,
        }
      : createdBy;
  return fromAction(await addMapping(body.data.keyword, categoryId, options));
}
