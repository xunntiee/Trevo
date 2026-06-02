import { z } from "zod";

export const publicPaymentProviderSchema = z.enum(["vnpay"]);

const organizationMetadataSchema = z.object({
  payment: z
    .object({
      provider: publicPaymentProviderSchema.default("vnpay"),
    })
    .default({
      provider: "vnpay",
    }),
});

export type PublicPaymentProvider = z.infer<typeof publicPaymentProviderSchema>;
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
