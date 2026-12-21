import { z } from "zod";

export const PASSWORD_ERROR = "Password is required";

export const loginBodySchema = z.object(
  { password: z.string({ error: PASSWORD_ERROR }) },
  { error: PASSWORD_ERROR }
);

/** Status sesi berdasarkan cookie `finance_parser_session`. */
export const authStatusResponseSchema = z.object({
  authenticated: z.boolean(),
});
