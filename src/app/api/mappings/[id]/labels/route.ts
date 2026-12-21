import { NextRequest } from "next/server";
import { updateMappingLabels } from "@/services/mappings";
import { isApiAuthorized } from "@/lib/api/auth";
import { fromAction, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { replaceMappingLabelsBodySchema } from "@/lib/api/schemas/mappings";

type Params = { params: Promise<{ id: string }> };

export async function PUT(request: NextRequest, { params }: Params) {
  if (!isApiAuthorized(request)) return unauthorized();
  const { id } = await params;
  const body = await parseJsonBody(request, replaceMappingLabelsBodySchema);
  if (!body.ok) return body.response;
  return fromAction(
    await updateMappingLabels(
      id,
      body.data.labelIds,
      body.data.updatedBy ?? "user"
    )
  );
}
