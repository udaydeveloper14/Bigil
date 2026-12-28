import { z } from 'zod';
import { isValidLocalDateString } from './dates';

export const paymentMethodSchema = z.enum(['upi', 'cash', 'card', 'bank']);
export const needOrWantSchema = z.enum(['need', 'want']);
export const todoPrioritySchema = z.enum(['low', 'medium', 'high']);

export const localDateSchema = z
  .string()
  .refine(isValidLocalDateString, 'Please choose a valid calendar date (YYYY-MM-DD).');

export const expenseInputSchema = z.object({
  amountPaise: z.number().int().positive('Amount must be greater than zero.'),
  categoryId: z.string().min(1, 'Please pick a category.'),
  itemName: z.string().max(120, 'Item name is too long.').default(''),
  note: z.string().max(500, 'Note is too long.').default(''),
  paymentMethod: paymentMethodSchema,
  needOrWant: needOrWantSchema,
  localDate: localDateSchema,
  localTime: z.string().regex(/^\d{2}:\d{2}$/).default('12:00'),
});

export const incomeInputSchema = z.object({
  amountPaise: z.number().int().positive('Amount must be greater than zero.'),
  categoryId: z.string().min(1, 'Please pick a category.'),
  source: z.string().max(120, 'Source is too long.').default(''),
  note: z.string().max(500, 'Note is too long.').default(''),
  paymentMethod: paymentMethodSchema,
  localDate: localDateSchema,
});

export const categoryInputSchema = z.object({
  name: z.string().trim().min(1, 'Category name is required.').max(32, 'Max 32 characters.'),
  icon: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Pick a valid hex color.'),
  kind: z.enum(['expense', 'income', 'both']),
});

export const todoInputSchema = z.object({
  title: z.string().trim().min(1, 'Task title is required.').max(140, 'Max 140 characters.'),
  notes: z.string().max(600).default(''),
  dueDate: localDateSchema,
  dueTime: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional()
    .nullable(),
  priority: todoPrioritySchema,
  categoryId: z.string().optional().nullable(),
});
