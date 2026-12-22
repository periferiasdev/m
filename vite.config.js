import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { fileURLToPath } from "node:url";
import path from "node:path";

const repositoryRoot = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(repositoryRoot, "Crear Web");

export default defineConfig({
  root: appRoot,
  plugins: [react()],
  base: "./",
  build: {
    outDir: path.resolve(repositoryRoot, "dist/crear-web"),
    emptyOutDir: true,
    sourcemap: false,
    rollupOptions: {
      input: path.resolve(appRoot, "suite-creativa.html"),
      output: {
        entryFileNames: "assets/[name]-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]"
      }
    }
  }
});
