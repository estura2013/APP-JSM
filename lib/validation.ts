import { z } from 'zod';

/** Max amount we accept in paise-free integer rupees (₹10 crore). */
const MAX_AMOUNT = 100_000_000;

const amount = z
  .number()
  .int('Amount must be a whole number of rupees')
  .min(0, 'Amount cannot be negative')
  .max(MAX_AMOUNT, 'Amount is too large');

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the format YYYY-MM-DD');

export const customerInputSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(120),
  contact: z.string().trim().max(80).default(''),
  address: z.string().trim().max(200).default(''),
  openingBalance: amount.default(0),
  notes: z.string().trim().max(1000).default(''),
});

export const customerPatchSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(120).optional(),
  contact: z.string().trim().max(80).optional(),
  address: z.string().trim().max(200).optional(),
  openingBalance: amount.optional(),
  notes: z.string().trim().max(1000).optional(),
});

export const entryInputSchema = z
  .object({
    date: isoDate,
    customerId: z.string().min(1, 'Select a customer'),
    description: z.string().trim().min(1, 'Description is required').max(200),
    quantity: z.number().int().min(0).max(1_000_000).default(1),
    unitPrice: amount.default(0),
    saleAmount: amount,
    paidAmount: amount,
    paymentMode: z.enum(['cash', 'upi', 'cheque']),
    remarks: z.string().trim().max(1000).default(''),
  })
  .refine((value) => value.saleAmount > 0 || value.paidAmount > 0, {
    message: 'Enter a sale amount, an amount paid, or both',
    path: ['saleAmount'],
  });

export const entryPatchSchema = z
  .object({
    date: isoDate.optional(),
    customerId: z.string().min(1).optional(),
    description: z.string().trim().min(1).max(200).optional(),
    quantity: z.number().int().min(0).max(1_000_000).optional(),
    unitPrice: amount.optional(),
    saleAmount: amount.optional(),
    paidAmount: amount.optional(),
    paymentMode: z.enum(['cash', 'upi', 'cheque']).optional(),
    remarks: z.string().trim().max(1000).optional(),
  })
  .refine((value) => Object.keys(value).length > 0, {
    message: 'No fields to update',
  });

export type CustomerInput = z.infer<typeof customerInputSchema>;
export type EntryInput = z.infer<typeof entryInputSchema>;

export const invitationInputSchema = z.object({
  email: z.string().trim().email('Enter a valid email address'),
  role: z.enum(['admin', 'staff']),
});

export type InvitationInput = z.infer<typeof invitationInputSchema>;
