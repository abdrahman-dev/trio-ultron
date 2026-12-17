import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { z } from "zod";

const envFile = fileURLToPath(new URL("../../../.env", import.meta.url));

if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
}

const originSchema = z.string().refine((value) => {
  try {
    return new URL(value).origin === value;
  } catch {
    return false;
  }
}, "must be an exact origin (for example http://localhost:5173)");

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  HOST: z.string().min(1).default("127.0.0.1"),
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
  DATABASE_URL: z.string().regex(/^postgres(?:ql)?:\/\//, "must be a PostgreSQL connection URL"),
  FRONTEND_ORIGIN: originSchema,
  CF_API_BASE_URL: z.url().default("https://codeforces.com/api"),
  CHALLENGE_CONTEST_ID: z.string().default(""),
  CHALLENGE_INDEX: z.string().default(""),
  SYNC_COOLDOWN_SECONDS: z.coerce.number().int().min(1).default(120),
  AUTH_LOGIN_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(60),
  AUTH_LOGIN_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(900),
  AUTH_REGISTER_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(20),
  AUTH_REGISTER_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(3600),
  AUTH_CHANGE_PASSWORD_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(30),
  AUTH_CHANGE_PASSWORD_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(900),
  AUTH_CF_CHALLENGE_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(5),
  AUTH_CF_CHALLENGE_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(3600),
  AUTH_CF_CHALLENGE_IP_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(100),
  AUTH_CF_CHALLENGE_IP_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(3600),
  AUTH_CF_VERIFY_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(10),
  AUTH_CF_VERIFY_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(3600),
  AUTH_CF_VERIFY_IP_RATE_LIMIT_MAX: z.coerce.number().int().min(1).default(200),
  AUTH_CF_VERIFY_IP_RATE_LIMIT_WINDOW_SECONDS: z.coerce.number().int().min(1).default(3600),
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
});

export type Env = z.infer<typeof envSchema>;

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const details = parsed.error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
  console.error(`Invalid environment configuration: ${details}`);
  process.exit(1);
}

export const env: Env = parsed.data;
