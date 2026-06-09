import { z } from "zod";

export const publicPaymentProviderSchema = z.enum(["sepay"]);
const storefrontOriginsSchema = z.array(z.string()).default([]);

const sepayPaymentConfigSchema = z.object({
  bankCode: z.string().default(""),
  bankAccount: z.string().default(""),
  accountName: z.string().default(""),
  qrTemplate: z.string().default("compact"),
  webhookSecret: z.string().default(""),
});

const organizationMetadataSchema = z.object({
  publicStorefrontOrigins: storefrontOriginsSchema,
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
export type StorefrontOrigins = z.infer<typeof storefrontOriginsSchema>;

export function normalizeOrigin(value: string) {
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }

    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

export function normalizeStorefrontOrigins(value: unknown): string[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return [
    ...new Set(
      value
        .map((item) => normalizeOrigin(String(item)))
        .filter((origin): origin is string => Boolean(origin)),
    ),
  ];
}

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
    return {
      ...parsed.data,
      publicStorefrontOrigins: normalizeStorefrontOrigins(parsed.data.publicStorefrontOrigins),
    };
  }

  return organizationMetadataSchema.parse({});
}
