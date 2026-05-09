/**
 * Navbar unit tests — focuses on the conditional rendering logic that varies
 * with auth state and cart count. Mocks both contexts so we can drive every
 * combination without a real backend.
 */
import React from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi, beforeEach } from "vitest";

vi.mock("../../src/context/AuthContext.jsx", () => ({ useAuth: vi.fn() }));
vi.mock("../../src/context/CartContext.jsx", () => ({ useCart: vi.fn() }));

import Navbar from "../../src/components/Navbar.jsx";
import { useAuth } from "../../src/context/AuthContext.jsx";
import { useCart } from "../../src/context/CartContext.jsx";

function renderNavbar(initialPath = "/") {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Navbar />
    </MemoryRouter>
  );
}

describe("Navbar", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useCart.mockReturnValue({ itemCount: 0 });
  });

  describe("guest user (not logged in)", () => {
    beforeEach(() => {
      useAuth.mockReturnValue({ user: null, logout: vi.fn() });
    });

    it("shows Sign In and Register links", () => {
      renderNavbar();
      expect(screen.getByRole("link", { name: "Sign In" })).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Register" })).toBeInTheDocument();
    });

    it("does not show Sign Out, My Orders, or Admin", () => {
      renderNavbar();
      expect(screen.queryByRole("button", { name: "Sign Out" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "My Orders" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    });
  });

  describe("regular logged-in user", () => {
    beforeEach(() => {
      useAuth.mockReturnValue({
        user: { id: 1, email: "demo@example.com", is_admin: false },
        logout: vi.fn(),
      });
    });

    it("shows My Orders + Sign Out, hides Sign In/Register", () => {
      renderNavbar();
      expect(screen.getByRole("link", { name: "My Orders" })).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "Sign Out" })).toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Sign In" })).not.toBeInTheDocument();
      expect(screen.queryByRole("link", { name: "Register" })).not.toBeInTheDocument();
    });

    it("does NOT show the Admin link for non-admin users", () => {
      renderNavbar();
      expect(screen.queryByRole("link", { name: "Admin" })).not.toBeInTheDocument();
    });

    it("clicking Sign Out calls logout()", async () => {
      const logout = vi.fn();
      useAuth.mockReturnValue({
        user: { id: 1, is_admin: false },
        logout,
      });
      const user = userEvent.setup();
      renderNavbar();
      await user.click(screen.getByRole("button", { name: "Sign Out" }));
      expect(logout).toHaveBeenCalledOnce();
    });
  });

  describe("admin user", () => {
    beforeEach(() => {
      useAuth.mockReturnValue({
        user: { id: 2, email: "admin@example.com", is_admin: true },
        logout: vi.fn(),
      });
    });

    it("shows the Admin link", () => {
      renderNavbar();
      expect(screen.getByRole("link", { name: "Admin" })).toBeInTheDocument();
    });
  });

  describe("cart badge", () => {
    beforeEach(() => {
      useAuth.mockReturnValue({
        user: { id: 1, is_admin: false },
        logout: vi.fn(),
      });
    });

    it("shows no badge number when itemCount is 0", () => {
      useCart.mockReturnValue({ itemCount: 0 });
      renderNavbar();
      const cartLink = screen.getByRole("link", { name: /Cart/i });
      // Numeric badge isn't rendered; we shouldn't find any digit
      expect(cartLink.textContent).not.toMatch(/\d/);
    });

    it("shows the count when itemCount > 0", () => {
      useCart.mockReturnValue({ itemCount: 4 });
      renderNavbar();
      const cartLink = screen.getByRole("link", { name: /Cart/i });
      expect(cartLink).toHaveTextContent("4");
    });

    it("uses singular 'item' in the aria-label when count is 1", () => {
      useCart.mockReturnValue({ itemCount: 1 });
      renderNavbar();
      expect(screen.getByRole("link", { name: "Cart (1 item)" })).toBeInTheDocument();
    });

    it("uses plural 'items' in the aria-label when count is greater than 1", () => {
      useCart.mockReturnValue({ itemCount: 3 });
      renderNavbar();
      expect(screen.getByRole("link", { name: "Cart (3 items)" })).toBeInTheDocument();
    });
  });

  describe("active route highlighting", () => {
    beforeEach(() => {
      useAuth.mockReturnValue({
        user: { id: 1, is_admin: true },
        logout: vi.fn(),
      });
    });

    it("highlights the My Orders link when on /orders", () => {
      renderNavbar("/orders");
      const link = screen.getByRole("link", { name: "My Orders" });
      // Active links are distinguished by inline color #0071e3 and fontWeight 500
      expect(link).toHaveStyle({ color: "rgb(0, 113, 227)" });
    });

    it("does NOT highlight My Orders when on a different route", () => {
      renderNavbar("/");
      const link = screen.getByRole("link", { name: "My Orders" });
      // Default text colour is the dark grey #1d1d1f
      expect(link).toHaveStyle({ color: "rgb(29, 29, 31)" });
    });
  });
});
