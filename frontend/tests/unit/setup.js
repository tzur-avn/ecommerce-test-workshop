// Test runtime setup — runs once per test file before any test executes.
// 1. Pulls in jest-dom's expressive matchers (toBeInTheDocument, toBeVisible, etc.)
// 2. Wires up React Testing Library's auto-cleanup so DOM state doesn't leak
//    between tests in the same file.
import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

afterEach(() => {
  cleanup();
});
