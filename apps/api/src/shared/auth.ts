import { betterAuth } from "better-auth";
import { admin } from "better-auth/plugins";
import "dotenv/config";
import { Pool } from "pg";

export const auth = betterAuth({
  database: new Pool({ connectionString: process.env.DATABASE_URL! }),
  secret: process.env.BETTER_AUTH_SECRET!,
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
