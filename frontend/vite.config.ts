import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  build: {
    // ethers v6 chiếm phần lớn bundle (~400 kB) — chấp nhận được với ứng dụng demo
    chunkSizeWarningLimit: 1000,
  },
});
