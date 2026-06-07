import { z } from "zod";

const publicPaymentProviderSchema = z.enum(["sepay"]);
const sepayPaymentConfigSchema = z.object({
  bankCode: z.string().default(""),
  bankAccount: z.string().default(""),
  accountName: z.string().default(""),
  qrTemplate: z.string().default("compact"),
  webhookSecret: z.string().default(""),
});

const organizationMetadataSchema = z.object({
  legalName: z.string().default(""),
  organizationCode: z.string().default(""),
  taxId: z.string().default(""),
  phone: z.string().default(""),
  email: z.string().default(""),
  address: z.string().default(""),
  website: z.string().default(""),
  supportPhone: z.string().default(""),
  supportEmail: z.string().default(""),
  currencyCode: z.string().default("VND"),
  locale: z.string().default("vi-VN"),
  timezone: z.string().default("Asia/Ho_Chi_Minh"),
  coverImageUrl: z.string().default(""),
  brandColor: z.string().default(""),
  storefrontHeadline: z.string().default(""),
  orderPrefix: z.string().default("OD"),
  invoicePrefix: z.string().default("INV"),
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
  integrations: z
    .object({
      googleDriveConnected: z.boolean().default(false),
    })
    .default({
      googleDriveConnected: false,
    }),
});

export type OrganizationMetadata = z.infer<typeof organizationMetadataSchema>;
export type SepayPaymentConfig = z.infer<typeof sepayPaymentConfigSchema>;

export function parseOrganizationMetadata(raw: unknown): OrganizationMetadata {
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

export function mergeOrganizationMetadata(
  currentRaw: unknown,
  patch: Partial<OrganizationMetadata>,
) {
  const current = parseOrganizationMetadata(currentRaw);
  return {
    ...current,
    ...patch,
    payment: {
      ...current.payment,
      ...(patch.payment ?? {}),
    },
    integrations: {
      ...current.integrations,
      ...(patch.integrations ?? {}),
    },
  };
}
