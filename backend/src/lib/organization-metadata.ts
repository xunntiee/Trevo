import { z } from "zod";

export const publicPaymentProviderSchema = z.enum(["vnpay", "bank_transfer"]);

const organizationMetadataSchema = z.object({
  payment: z
    .object({
      provider: publicPaymentProviderSchema.default("bank_transfer"),
      bankName: z.string().default(""),
      accountNumber: z.string().default(""),
      accountHolder: z.string().default(""),
      webhookSecret: z.string().default(""),
    })
    .default({
      provider: "bank_transfer",
      bankName: "",
      accountNumber: "",
      accountHolder: "",
      webhookSecret: "",
    }),
});

export type PublicPaymentProvider = z.infer<typeof publicPaymentProviderSchema>;
export type OrganizationMetadata = z.infer<typeof organizationMetadataSchema>;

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
