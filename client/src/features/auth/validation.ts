export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;
export const DISPLAY_NAME_MAX_LENGTH = 80;

const EMAIL_MAX_LENGTH = 254;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Keep in sync with the server-side registration policy.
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

export interface LoginValues {
  email: string;
  password: string;
}

export interface RegisterValues {
  displayName: string;
  email: string;
  password: string;
}

export type LoginErrors = Partial<Record<keyof LoginValues, string>>;
export type RegisterErrors = Partial<Record<keyof RegisterValues, string>>;

export interface ChangePasswordValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

export type ChangePasswordErrors = Partial<Record<keyof ChangePasswordValues, string>>;

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

function validateEmail(email: string): string | undefined {
  const normalized = email.trim();

  if (normalized.length === 0) {
    return "Email is required";
  }

  if (normalized.length > EMAIL_MAX_LENGTH) {
    return "Email is too long";
  }

  if (!EMAIL_PATTERN.test(normalized)) {
    return "Enter a valid email address";
  }

  return undefined;
}

function validateLoginPassword(password: string): string | undefined {
  if (password.length === 0) {
    return "Password is required";
  }

  if (password.length > 1024) {
    return "Password is too long";
  }

  return undefined;
}

function validateRegistrationPassword(password: string): string | undefined {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters`;
  }

  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Password must be at most ${PASSWORD_MAX_LENGTH} characters`;
  }

  if (COMMON_PASSWORDS.has(password.toLowerCase())) {
    return "Choose a less common password";
  }

  return undefined;
}

function validateDisplayName(displayName: string): string | undefined {
  const trimmed = displayName.trim();

  if (trimmed.length === 0) {
    return "Display name is required";
  }

  if (trimmed.length > DISPLAY_NAME_MAX_LENGTH) {
    return `Display name must be at most ${DISPLAY_NAME_MAX_LENGTH} characters`;
  }

  if (/[\u0000-\u001F\u007F]/.test(trimmed)) {
    return "Display name must not contain control characters";
  }

  return undefined;
}

export function validateLogin(values: LoginValues): LoginErrors {
  return {
    email: validateEmail(values.email),
    password: validateLoginPassword(values.password),
  };
}

export function validateRegistration(values: RegisterValues): RegisterErrors {
  return {
    displayName: validateDisplayName(values.displayName),
    email: validateEmail(values.email),
    password: validateRegistrationPassword(values.password),
  };
}

function validateCurrentPassword(password: string): string | undefined {
  if (password.length === 0) {
    return "Current password is required";
  }

  if (password.length > 1024) {
    return "Current password is too long";
  }

  return undefined;
}

export function validateChangePassword(values: ChangePasswordValues): ChangePasswordErrors {
  const newPasswordError = validateRegistrationPassword(values.newPassword);
  let confirmPasswordError: string | undefined;

  if (values.confirmPassword.length === 0) {
    confirmPasswordError = "Confirm your new password";
  } else if (values.confirmPassword !== values.newPassword) {
    confirmPasswordError = "Passwords do not match";
  }

  return {
    currentPassword: validateCurrentPassword(values.currentPassword),
    newPassword: newPasswordError,
    confirmPassword: confirmPasswordError,
  };
}
