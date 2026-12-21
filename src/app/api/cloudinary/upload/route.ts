import { NextRequest } from "next/server";
import { uploadImageToCloudinary } from "@/services/cloudinary";
import { isApiAuthorized } from "@/lib/api/auth";
import { fail, ok, unauthorized } from "@/lib/api/utils";
import { parseJsonBody } from "@/lib/api/validation";
import { uploadImageBodySchema } from "@/lib/api/schemas/cloudinary";

export async function POST(request: NextRequest) {
  if (!isApiAuthorized(request)) return unauthorized();
  const body = await parseJsonBody(request, uploadImageBodySchema);
  if (!body.ok) return body.response;
  const url = await uploadImageToCloudinary(body.data.base64);
  if (!url) return fail("Failed to upload image", 500);
  return ok({ data: url });
}
