import { defineConfig } from "vite";
import fs from "node:fs";
import crypto from "node:crypto";

// The operator console lives at a secret path. Only its SHA-256 is shipped in the bundle.
// Set MENUBOLI_ADMIN_PATH when building, or keep it in the (git-ignored) file .admin-path.
const adminPath = (process.env.MENUBOLI_ADMIN_PATH || (fs.existsSync(".admin-path") ? fs.readFileSync(".admin-path", "utf8") : "")).trim().replace(/^\/+|\/+$/g, "");
const adminHash = adminPath ? crypto.createHash("sha256").update(adminPath).digest("hex") : "0".repeat(64);
const target = process.env.MENUBOLI_TARGET === "app" ? "app" : "web";

export default defineConfig({
  base: process.env.MENUBOLI_BASE || "/",
  define: {
    __ADMIN_HASH__: JSON.stringify(adminHash),
    "import.meta.env.MENUBOLI_TARGET": JSON.stringify(target),
  },
  build: {
    outDir: "dist",
    target: ["es2020", "chrome80", "safari14"],
    assetsInlineLimit: 0,
    cssCodeSplit: false,
    sourcemap: false,
    rollupOptions: {
      output: {
        entryFileNames: "assets/m-[hash].js",
        chunkFileNames: "assets/c-[hash].js",
        assetFileNames: "assets/a-[hash][extname]",
      },
    },
  },
  server: { host: "127.0.0.1" },
});
