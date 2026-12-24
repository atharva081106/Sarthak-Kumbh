import { z } from 'zod';

const DEV_DB = 'postgresql://sarthak:sarthak_dev_password_change_me@localhost:5432/sarthak_kumbh';
const DEV_ACCESS = 'dev_only_access_secret_replace_with_64_chars_in_production_12345';
const DEV_REFRESH = 'dev_only_refresh_secret_replace_with_64_chars_in_production_1234';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default(DEV_DB),
  REDIS_URL: z.string().min(1).default('redis://localhost:6379'),
  JWT_ACCESS_SECRET: z.string().min(32).default(DEV_ACCESS),
  JWT_REFRESH_SECRET: z.string().min(32).default(DEV_REFRESH),
  JWT_ACCESS_TTL: z.string().default('15m'),
  JWT_REFRESH_TTL: z.string().default('7d'),
  CORS_ORIGINS: z.string().default('http://localhost:3000,http://127.0.0.1:3000'),
  THROTTLE_TTL_MS: z.coerce.number().int().positive().default(60000),
  THROTTLE_LIMIT: z.coerce.number().int().positive().default(120),
});

export const env = envSchema.parse(process.env);

if (env.NODE_ENV === 'production') {
  if (
    env.DATABASE_URL === DEV_DB ||
    env.JWT_ACCESS_SECRET === DEV_ACCESS ||
    env.JWT_REFRESH_SECRET === DEV_REFRESH
  ) {
    throw new Error(
      'Production environment requires explicit DATABASE_URL, JWT_ACCESS_SECRET, and JWT_REFRESH_SECRET',
    );
  }
}
