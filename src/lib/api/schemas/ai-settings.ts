import { z } from "zod";

export const AI_SETTINGS_ERROR =
  "provider must be gemini or swiftrouter, activeModel is required";

export const aiProviderSchema = z.enum(["gemini", "swiftrouter"]);

/** Konfigurasi AI yang dibaca dari cookie `finance_parser_ai_settings` atau env. */
export const aiSettingsSchema = z.object({
  provider: aiProviderSchema,
  activeModel: z.string(),
});

export const saveAiSettingsBodySchema = z.object(
  {
    provider: z.enum(["gemini", "swiftrouter"], { error: AI_SETTINGS_ERROR }),
    activeModel: z
      .string({ error: AI_SETTINGS_ERROR })
      .min(1, { error: AI_SETTINGS_ERROR }),
  },
  { error: AI_SETTINGS_ERROR }
);

const AI_CONFIG_ERROR =
  "aiConfig must be an object with provider and activeModel";

/**
 * Konfigurasi AI opsional pada request klasifikasi/pindai nota. `provider`
 * bebas: nilai di luar "gemini"/"swiftrouter" jatuh ke provider Gemini.
 *
 * Catatan: `z.object(..., { error }).optional()` di Zod 4 melaporkan error
 * object-level saat key tidak ada, jadi pesan error hanya dipasang per field.
 */
export const aiConfigSchema = z
  .object({
    provider: z.string({ error: AI_CONFIG_ERROR }),
    activeModel: z.string({ error: AI_CONFIG_ERROR }),
  })
  .describe("Override konfigurasi AI untuk request ini.")
  .optional();
