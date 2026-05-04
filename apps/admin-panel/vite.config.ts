import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "path";
import { defineConfig } from "vite";
import { talkoraAdminBff } from "./vite-plugin-talkora-admin-bff";

// https://vite.dev/config/
export default defineConfig({
	plugins: [talkoraAdminBff(), react(), tailwindcss()],
	server: {
		port: 5174,
	},
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "./src"),
		},
	},
});
