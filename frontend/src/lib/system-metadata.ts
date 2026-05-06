import { z } from "zod";

const organizationMetadataSchema = z.object({
  taxId: z.string().default(""),
  phone: z.string().default(""),
  email: z.string().default(""),
  address: z.string().default(""),
  website: z.string().default(""),
  payment: z
    .object({
      bankName: z.string().default(""),
      accountNumber: z.string().default(""),
      accountHolder: z.string().default(""),
      webhookSecret: z.string().default(""),
    })
    .default({
      bankName: "",
      accountNumber: "",
      accountHolder: "",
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

export function parseOrganizationMetadata(raw: unknown): OrganizationMetadata {
  const parsed = organizationMetadataSchema.safeParse(raw);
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
