/**
 * CartContext unit tests — exercises the context's exposed surface (cart state,
 * itemCount, add/update/remove/clear/refresh) without going near the network.
 *
 * Strategy: mock both axios collaborators (api/cart.js + api/client.js setAccessToken)
 * and the dependent AuthContext at the module level, then render a small consumer
 * component and assert on what the context produces.
 */
import React from "react";
import { render, screen, act } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, beforeEach, vi } from "vitest";

// Mock the API surface — every call returns whatever we tell it to.
vi.mock("../../src/api/cart.js", () => ({
  fetchCart: vi.fn(),
  addItem: vi.fn(),
  updateItem: vi.fn(),
  removeItem: vi.fn(),
  clearCart: vi.fn(),
}));

// Mock AuthContext to control the user state CartContext reacts to.
vi.mock("../../src/context/AuthContext.jsx", () => ({
  useAuth: vi.fn(),
}));

import { CartProvider, useCart } from "../../src/context/CartContext.jsx";
import * as cartApi from "../../src/api/cart.js";
import { useAuth } from "../../src/context/AuthContext.jsx";

// Tiny consumer that surfaces the context's values into the DOM so tests can
// assert against them without messy provider→consumer wiring.
function Consumer() {
  const { cart, itemCount, add, update, remove, clear, refresh } = useCart();
  return (
    <div>
      <span data-testid="item-count">{itemCount}</span>
      <span data-testid="cart-state">
        {cart === null ? "null" : `loaded:${cart.items.length}`}
      </span>
      <button onClick={() => add(42, 2)}>add</button>
      <button onClick={() => update(1, 5)}>update</button>
      <button onClick={() => remove(1)}>remove</button>
      <button onClick={() => clear()}>clear</button>
      <button onClick={() => refresh()}>refresh</button>
    </div>
  );
}

function renderWithProviders() {
  return render(
    <CartProvider>
      <Consumer />
    </CartProvider>
  );
}

describe("CartContext", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("starts with cart=null and itemCount=0 when no user is logged in", async () => {
    useAuth.mockReturnValue({ user: null, isLoading: false });

    renderWithProviders();

    expect(screen.getByTestId("cart-state")).toHaveTextContent("null");
    expect(screen.getByTestId("item-count")).toHaveTextContent("0");
    // Important: don't pre-fetch the cart for guests — that would 401.
    expect(cartApi.fetchCart).not.toHaveBeenCalled();
  });

  it("auto-fetches the cart when a user logs in", async () => {
    useAuth.mockReturnValue({ user: { id: 1, email: "x@y.z" }, isLoading: false });
    cartApi.fetchCart.mockResolvedValue({
      id: 7,
      items: [{ id: 1, product_id: 99, quantity: 3, product: { price: "10.00" } }],
      total: "30.00",
    });

    await act(async () => {
      renderWithProviders();
    });

    expect(cartApi.fetchCart).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("cart-state")).toHaveTextContent("loaded:1");
    // itemCount sums quantity across lines
    expect(screen.getByTestId("item-count")).toHaveTextContent("3");
  });

  it("itemCount sums quantities across multiple lines", async () => {
    useAuth.mockReturnValue({ user: { id: 1 }, isLoading: false });
    cartApi.fetchCart.mockResolvedValue({
      id: 7,
      items: [
        { id: 1, product_id: 1, quantity: 2, product: { price: "5.00" } },
        { id: 2, product_id: 2, quantity: 4, product: { price: "5.00" } },
        { id: 3, product_id: 3, quantity: 1, product: { price: "5.00" } },
      ],
      total: "35.00",
    });

    await act(async () => {
      renderWithProviders();
    });

    expect(screen.getByTestId("item-count")).toHaveTextContent("7"); // 2+4+1
  });

  it("add() forwards to the API and updates state with the response", async () => {
    useAuth.mockReturnValue({ user: { id: 1 }, isLoading: false });
    cartApi.fetchCart.mockResolvedValue({ id: 7, items: [], total: "0.00" });
    cartApi.addItem.mockResolvedValue({
      id: 7,
      items: [{ id: 1, product_id: 42, quantity: 2, product: { price: "10.00" } }],
      total: "20.00",
    });

    const user = userEvent.setup();
    await act(async () => {
      renderWithProviders();
    });

    await user.click(screen.getByText("add"));

    expect(cartApi.addItem).toHaveBeenCalledWith(42, 2);
    expect(screen.getByTestId("item-count")).toHaveTextContent("2");
  });

  it("clear() resets the cart locally even though the server is the source of truth", async () => {
    useAuth.mockReturnValue({ user: { id: 1 }, isLoading: false });
    cartApi.fetchCart.mockResolvedValue({
      id: 7,
      items: [{ id: 1, product_id: 1, quantity: 5, product: { price: "1.00" } }],
      total: "5.00",
    });
    cartApi.clearCart.mockResolvedValue(undefined);

    const user = userEvent.setup();
    await act(async () => {
      renderWithProviders();
    });
    expect(screen.getByTestId("item-count")).toHaveTextContent("5");

    await user.click(screen.getByText("clear"));

    expect(cartApi.clearCart).toHaveBeenCalledOnce();
    expect(screen.getByTestId("item-count")).toHaveTextContent("0");
  });

  it("refresh() pulls a fresh cart — important after server-side mutations like checkout", async () => {
    useAuth.mockReturnValue({ user: { id: 1 }, isLoading: false });
    // First fetch (initial load) returns 2 items
    cartApi.fetchCart
      .mockResolvedValueOnce({
        id: 7,
        items: [
          { id: 1, product_id: 1, quantity: 1, product: { price: "10.00" } },
          { id: 2, product_id: 2, quantity: 1, product: { price: "5.00" } },
        ],
        total: "15.00",
      })
      // Second fetch (after refresh) returns empty — simulating the post-checkout state
      .mockResolvedValueOnce({ id: 7, items: [], total: "0.00" });

    const user = userEvent.setup();
    await act(async () => {
      renderWithProviders();
    });
    expect(screen.getByTestId("item-count")).toHaveTextContent("2");

    await user.click(screen.getByText("refresh"));

    expect(cartApi.fetchCart).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("item-count")).toHaveTextContent("0");
  });

  it("clears the cart when the user logs out", async () => {
    const auth = { user: { id: 1 }, isLoading: false };
    useAuth.mockImplementation(() => auth);
    cartApi.fetchCart.mockResolvedValue({
      id: 7,
      items: [{ id: 1, product_id: 1, quantity: 3, product: { price: "5.00" } }],
      total: "15.00",
    });

    const { rerender } = render(
      <CartProvider>
        <Consumer />
      </CartProvider>
    );

    await act(async () => {});
    expect(screen.getByTestId("item-count")).toHaveTextContent("3");

    // Log out — useAuth now returns null
    auth.user = null;
    rerender(
      <CartProvider>
        <Consumer />
      </CartProvider>
    );

    expect(screen.getByTestId("cart-state")).toHaveTextContent("null");
    expect(screen.getByTestId("item-count")).toHaveTextContent("0");
  });
});
