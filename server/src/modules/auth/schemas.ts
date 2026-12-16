import { z } from "zod";

export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const DISPLAY_NAME_MAX_LENGTH = 80;

const COMMON_PASSWORDS = new Set([
  "password",
  "password1",
  "passw0rd",
  "p@ssw0rd",
  "12345678",
  "123456789",
  "1234567890",
  "qwerty12",
  "qwerty123",
  "qwertyui",
  "asdfghjk",
  "iloveyou",
  "admin123",
  "letmein1",
  "welcome1",
  "monkey123",
  "dragon123",
  "football",
  "baseball",
  "sunshine",
  "princess",
  "trustno1",
  "master123",
  "shadow123",
  "superman",
  "starwars",
  "changeme",
  "abcd1234",
  "abc12345",
  "11111111",
  "00000000",
  "aaaaaaaa",
  "123456789012345",
  "1234567890123456",
  "111111111111111",
  "000000000000000",
  "password123456",
  "password1234567",
  "password12345678",
  "passwordpassword",
  "qwertyuiopasdfgh",
  "qwerty1234567890",
  "abc123456789012",
  "iloveyou1234567",
  "welcome123456789",
  "letmein123456789",
  "admin1234567890",
  "monkey1234567890",
  "dragon123456789",
  "football1234567",
  "baseball1234567",
  "passw0rd12345678",
  "p@ssw0rd12345678",
  "trustno123456789",
  "master123456789",
  "shadow123456789",
  "superman1234567",
  "starwars1234567",
  "aaaaaaaaaaaaaaa",
  "password!234567",
  "changeme12345678",
]);

const normalizedEmailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "Email is too long")
  .pipe(z.email("Enter a valid email address"));

const passwordSchema = z
  .string()
  .min(PASSWORD_MIN_LENGTH, `Password must be at least ${PASSWORD_MIN_LENGTH} characters`)
  .max(PASSWORD_MAX_LENGTH, `Password must be at most ${PASSWORD_MAX_LENGTH} characters`)
  .refine((value) => !COMMON_PASSWORDS.has(value.toLowerCase()), "Choose a less common password");

const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Display name is required")
  .max(DISPLAY_NAME_MAX_LENGTH, `Display name must be at most ${DISPLAY_NAME_MAX_LENGTH} characters`)
  .refine(
    (value) => !/[\u0000-\u001F\u007F]/.test(value),
    "Display name must not contain control characters",
  );

export const registerSchema = z.object({
  email: normalizedEmailSchema,
  password: passwordSchema,
  displayName: displayNameSchema,
});

export const loginSchema = z.object({
  email: normalizedEmailSchema,
  password: z.string().min(1, "Password is required").max(1024, "Password is too long"),
});

export const changePasswordSchema = z.object({
  currentPassword: z
    .string()
    .min(1, "Current password is required")
    .max(1024, "Current password is too long"),
  newPassword: passwordSchema,
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ChangePasswordInput = z.infer<typeof changePasswordSchema>;
