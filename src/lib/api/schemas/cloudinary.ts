import { z } from "zod";

export const BASE64_ERROR = "base64 is required";

export const uploadImageBodySchema = z.object(
  { base64: z.string({ error: BASE64_ERROR }) },
  { error: BASE64_ERROR }
);

/** `data` berisi URL aman (secure_url) hasil unggahan. */
export const uploadImageResponseSchema = z.object({ data: z.string() });

export const URL_ERROR = "url is required";

export const deleteImageBodySchema = z.object(
  { url: z.string({ error: URL_ERROR }) },
  { error: URL_ERROR }
);
