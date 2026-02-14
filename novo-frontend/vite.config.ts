import { fileURLToPath, URL } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import { devtools } from "@tanstack/devtools-vite";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import tsConfigPaths from "vite-tsconfig-paths";

export default defineConfig({
	plugins: [
		tsConfigPaths(),
		devtools(),
		tanstackStart(),
		viteReact({
			babel: {
				plugins: ["babel-plugin-react-compiler"],
			},
		}),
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
	],
	resolve: {
		alias: {
			"@": fileURLToPath(new URL("./src", import.meta.url)),
		},
	},
});
