/**
 * RequireAdmin guard tests.
 *
 * Three behaviours we care about:
 *   1. While auth is loading, render nothing — no flash of children, no flash redirect
 *   2. Redirect guests to /login
 *   3. Redirect non-admin users to /
 *   4. Render children for admin users
 *
 * Strategy: render the guard inside MemoryRouter with a sentinel route, mock
 * useAuth to drive each scenario, then assert on what landed in the DOM and
 * what URL the router moved us to.
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Routes, Route, useLocation } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../../src/context/AuthContext.jsx", () => ({ useAuth: vi.fn() }));

import RequireAdmin from "../../src/components/RequireAdmin.jsx";
import { useAuth } from "../../src/context/AuthContext.jsx";

// Tiny sentinel that prints the current path into the DOM so tests can assert
// on which route the guard sent the user to.
function RouteWatcher() {
  const location = useLocation();
  return <div data-testid="path">{location.pathname}</div>;
}

function renderGuarded() {
  return render(
    <MemoryRouter initialEntries={["/admin/products"]}>
      <Routes>
        <Route
          path="/admin/products"
          element={
            <RequireAdmin>
              <div data-testid="admin-content">Admin Only</div>
            </RequireAdmin>
          }
        />
        <Route path="/login" element={<RouteWatcher />} />
        <Route path="/" element={<RouteWatcher />} />
      </Routes>
    </MemoryRouter>
  );
}

describe("RequireAdmin", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("renders nothing while auth state is loading", () => {
    useAuth.mockReturnValue({ user: undefined, isLoading: true });

    renderGuarded();

    // No admin content, no redirect — just empty DOM until auth settles
    expect(screen.queryByTestId("admin-content")).not.toBeInTheDocument();
    expect(screen.queryByTestId("path")).not.toBeInTheDocument();
  });

  it("redirects guests to /login", () => {
    useAuth.mockReturnValue({ user: null, isLoading: false });

    renderGuarded();

    expect(screen.queryByTestId("admin-content")).not.toBeInTheDocument();
    expect(screen.getByTestId("path")).toHaveTextContent("/login");
  });

  it("redirects logged-in non-admin users to /", () => {
    useAuth.mockReturnValue({
      user: { id: 1, email: "demo@example.com", is_admin: false },
      isLoading: false,
    });

    renderGuarded();

    expect(screen.queryByTestId("admin-content")).not.toBeInTheDocument();
    expect(screen.getByTestId("path")).toHaveTextContent("/");
  });

  it("renders children when user is admin", () => {
    useAuth.mockReturnValue({
      user: { id: 2, email: "admin@example.com", is_admin: true },
      isLoading: false,
    });

    renderGuarded();

    expect(screen.getByTestId("admin-content")).toBeInTheDocument();
    expect(screen.getByText("Admin Only")).toBeVisible();
  });

  it("does NOT redirect admins (no path watcher rendered)", () => {
    // Sanity check that we're not also running the redirect path while admin
    useAuth.mockReturnValue({
      user: { is_admin: true },
      isLoading: false,
    });

    renderGuarded();

    expect(screen.queryByTestId("path")).not.toBeInTheDocument();
  });
});
