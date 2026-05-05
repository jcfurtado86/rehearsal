import { defineConfig, loadEnv } from "vite";
import { devtools } from "@tanstack/devtools-vite";
import viteReact from "@vitejs/plugin-react";
import tsConfigPaths from "vite-tsconfig-paths";
import tailwindcss from "@tailwindcss/vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import { fileURLToPath, URL } from "node:url";
import { validateServerEnv } from "./src/config/env";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { nitro } from 'nitro/vite'

export default defineConfig(({ mode }) => {
	const loadedEnv = loadEnv(mode, process.cwd(), "");
	validateServerEnv(loadedEnv);
	Object.assign(process.env, loadedEnv);

	return {
		plugins: [
			tsConfigPaths(),
			devtools(),
			tanstackStart(),
			nitro(),
			viteReact(),
			tailwindcss(),
			viteStaticCopy({
				targets: [
					{
						src: "node_modules/@ricky0123/vad-web/dist/vad.worklet.bundle.min.js",
						dest: "./",
					},
					{
						src: "node_modules/@ricky0123/vad-web/dist/silero_vad_v5.onnx",
						dest: "./",
					},
					{
						src: "node_modules/@ricky0123/vad-web/dist/silero_vad_legacy.onnx",
						dest: "./",
					},
					{
						src: "node_modules/onnxruntime-web/dist/*.wasm",
						dest: "./",
					},
					{
						src: "node_modules/onnxruntime-web/dist/*.mjs",
						dest: "./",
					},
				],
			}),
		].filter(Boolean),
		resolve: {
			alias: {
				"@": fileURLToPath(new URL("./src", import.meta.url)),
			},
		},
	};
});
