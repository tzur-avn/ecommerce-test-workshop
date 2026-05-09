import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";

// Separate config from vite.config.js so dev-server quirks (proxy, port) don't
// affect the test runner.
export default defineConfig({
  plugins: [react()],
  test: {
    globals: true,                          // describe/it/expect/vi available without imports
    environment: "jsdom",                    // browser-like DOM for React components
    setupFiles: ["./tests/unit/setup.js"],   // jest-dom matchers + cleanup
    include: ["tests/unit/**/*.{test,spec}.{js,jsx}"],
    css: false,                              // we don't render real CSS in unit tests
  },
});
