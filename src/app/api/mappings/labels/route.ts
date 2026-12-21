import { NextRequest } from "next/server";
import { upsertMappingLabelsByKeyword } from "@/services/mappings";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { upsertMappingLabelsBodySchema } from "@/lib/api/schemas/mappings";

export async function PUT(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, upsertMappingLabelsBodySchema);
  if (!body.ok) return body.response;
  return fromAction(
    await upsertMappingLabelsByKeyword(
      body.data.keyword,
      body.data.labelIds,
      body.data.createdBy ?? "user"
    )
  );
}
