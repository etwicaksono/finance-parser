import { NextRequest } from "next/server";
import { deleteImageFromCloudinary } from "@/services/cloudinary";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { deleteImageBodySchema } from "@/lib/api/schemas/cloudinary";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, deleteImageBodySchema);
  if (!body.ok) return body.response;
  const deleted = await deleteImageFromCloudinary(body.data.url);
  if (!deleted) return fail("Failed to delete image", 500);
  return ok({ success: true });
}
