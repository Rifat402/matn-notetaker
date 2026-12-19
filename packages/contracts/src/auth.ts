import { z } from 'zod';

export const PASSWORD_MIN_LENGTH = 10;

const emailSchema = z
  .email()
  .max(254)
  .transform((email) => email.toLowerCase());

export const registerSchema = z.object({
  email: emailSchema,
  password: z.string().min(PASSWORD_MIN_LENGTH).max(200),
  displayName: z.string().trim().min(1).max(80),
});
export type RegisterInput = z.infer<typeof registerSchema>;

/** Sign-in does not apply the sign-up length rules, so older passwords keep working. */
export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1).max(200),
});
export type SignInInput = z.infer<typeof signInSchema>;

export interface UserDto {
  id: string;
  email: string;
  displayName: string;
}
