import { z } from "zod";

export const publicPaymentProviderSchema = z.enum(["sepay"]);

const sepayPaymentConfigSchema = z.object({
  bankCode: z.string().default(""),
  bankAccount: z.string().default(""),
  accountName: z.string().default(""),
  qrTemplate: z.string().default("compact"),
  webhookSecret: z.string().default(""),
});

const organizationMetadataSchema = z.object({
  payment: z
    .object({
      provider: publicPaymentProviderSchema.default("sepay"),
      ...sepayPaymentConfigSchema.shape,
    })
    .default({
      provider: "sepay",
      bankCode: "",
      bankAccount: "",
      accountName: "",
      qrTemplate: "compact",
      webhookSecret: "",
    }),
});

export type PublicPaymentProvider = z.infer<typeof publicPaymentProviderSchema>;
export type SepayPaymentConfig = z.infer<typeof sepayPaymentConfigSchema>;
export type OrganizationMetadata = z.infer<typeof organizationMetadataSchema>;

export function parseOrganizationMetadata(raw: unknown): OrganizationMetadata {
  // The metadata column is now jsonb, so Drizzle already returns a parsed value.
  // We still tolerate legacy string payloads for callers that haven't been
  // migrated yet (e.g. raw API inputs during the rollout window).
  const normalizedRaw =
    typeof raw === "string"
      ? (() => {
          try {
            return JSON.parse(raw) as unknown;
          } catch {
            return raw;
          }
        })()
      : raw;

  const parsed = organizationMetadataSchema.safeParse(normalizedRaw);
  if (parsed.success) {
    return parsed.data;
  }

  return organizationMetadataSchema.parse({});
}
