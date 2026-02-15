import { defineConfig, loadEnv } from "vite"
import { devtools } from "@tanstack/devtools-vite"
import viteReact from "@vitejs/plugin-react"
import tsConfigPaths from "vite-tsconfig-paths"
import tailwindcss from "@tailwindcss/vite"
import { tanstackStart } from "@tanstack/react-start/plugin/vite"
import { fileURLToPath, URL } from "node:url"
import { nitro } from "nitro/vite"
import copy from "rollup-plugin-copy"

export default defineConfig(({ mode }) => {
  Object.assign(process.env, loadEnv(mode, process.cwd(), ""))

  return {
    plugins: [
      copy({
        targets: [
          {
            src: "node_modules/@ricky0123/vad-web/dist/vad.worklet.bundle.min.js",
            dest: "public",
          },
          {
            src: "node_modules/@ricky0123/vad-web/dist/silero_vad_v5.onnx",
            dest: "public",
          },
          {
            src: "node_modules/@ricky0123/vad-web/dist/silero_vad_legacy.onnx",
            dest: "public",
          },
          { src: "node_modules/onnxruntime-web/dist/*.wasm", dest: "public" },
          { src: "node_modules/onnxruntime-web/dist/*.mjs", dest: "public" },
        ],
        hook: "buildStart", // runs before anything else
      }),
      tsConfigPaths(),
      devtools(),
      tanstackStart(),
      nitro(),
      viteReact(),
      tailwindcss(),
    ].filter(Boolean),
    resolve: {
      alias: {
        "@": fileURLToPath(new URL("./src", import.meta.url)),
      },
    },
  }
})
