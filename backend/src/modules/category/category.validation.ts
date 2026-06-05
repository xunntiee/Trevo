import { z } from "zod";

const optionalText = z
  .string()
  .trim()
  .transform((value) => (value.length > 0 ? value : null))
  .nullable()
  .optional();

export const categoryIdParamsSchema = z.object({
  id: z.string().trim().min(1),
});

export const createCategoryBodySchema = z.object({
  name: z.string().trim().min(2),
  description: optionalText,
  parentCategoryId: optionalText,
});

export const updateCategoryBodySchema = z
  .object({
    name: z.string().trim().min(2).optional(),
    description: optionalText,
    parentCategoryId: optionalText,
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, {
    message: "At least one field must be provided",
  });
