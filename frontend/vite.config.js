import { resolve } from "node:path"
import { fileURLToPath } from "node:url"
import react from "@vitejs/plugin-react"
import { defineConfig, loadEnv } from "vite"

const projectRoot = resolve(fileURLToPath(new URL(".", import.meta.url)), "..")

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, "")
  const apiPort = Number(env.PORT) || 3000

  return {
    envDir: projectRoot,
    cacheDir: resolve(projectRoot, "node_modules", ".vite"),
    plugins: [react()],
    server: {
      port: Number(env.FRONTEND_PORT) || 5173,
      strictPort: true,
      proxy: {
        "/api": {
          target: `http://localhost:${apiPort}`,
          changeOrigin: true,
          ws: true,
        },
      },
    },
  }
})
