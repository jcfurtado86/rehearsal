import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import "dotenv/config";
import { Pool } from "pg";

const DEFAULT_WEB_ORIGINS = ["http://localhost:5173", "http://127.0.0.1:5173"] as const;

function getTrustedOrigins() {
  const configuredOrigins = (process.env.WEB_ORIGIN ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);

  return Array.from(new Set([...DEFAULT_WEB_ORIGINS, ...configuredOrigins]));
}

export const auth = betterAuth({
  database: new Pool({ connectionString: process.env.DATABASE_URL! }),
  secret: process.env.BETTER_AUTH_SECRET!,
  trustedOrigins: getTrustedOrigins(),
  emailAndPassword: {
    enabled: true
  },
  user: {
    additionalFields: {
      role: {
        type: ["user", "admin"],
        required: true,
        defaultValue: "user",
        input: false, // don't allow user to set role
      },
    },
  },
  plugins: [admin()]
});
