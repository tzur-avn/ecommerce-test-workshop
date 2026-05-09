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
    coverage: {
      provider: "v8",                        // V8's built-in coverage; no Babel instrumentation
      reporter: ["text", "html", "lcov"],    // CLI summary + HTML for humans + lcov for CI services
      include: [
        // Only the things we care about — Layout/Auth/Cart pages are E2E-tested
        "src/components/Navbar.jsx",
        "src/components/RequireAdmin.jsx",
        "src/context/CartContext.jsx",
      ],
      thresholds: {
        // Fail-under gate so coverage doesn't silently regress
        lines: 80,
        statements: 80,
        functions: 80,
        branches: 75,
      },
    },
  },
});
