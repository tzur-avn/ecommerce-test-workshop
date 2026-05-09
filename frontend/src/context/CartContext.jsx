import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useAuth } from "./AuthContext";
import { addItem, clearCart, fetchCart, removeItem, updateItem } from "../api/cart";

const CartContext = createContext(null);

export function CartProvider({ children }) {
  const { user } = useAuth();
  const [cart, setCart] = useState(null); // null = not loaded

  // Re-fetch the authoritative cart from the server. Used internally on user change,
  // and exposed so other flows (e.g. checkout) can sync local state when the server
  // mutated the cart outside of this context (orders endpoint clears the cart on success).
  const refresh = useCallback(async () => {
    try {
      const data = await fetchCart();
      setCart(data);
    } catch {
      setCart(null);
    }
  }, []);

  // Load cart whenever the logged-in user changes
  useEffect(() => {
    if (user) {
      refresh();
    } else {
      setCart(null);
    }
  }, [user, refresh]);

  const add = useCallback(async (product_id, quantity = 1) => {
    const updated = await addItem(product_id, quantity);
    setCart(updated);
  }, []);

  const update = useCallback(async (item_id, quantity) => {
    const updated = await updateItem(item_id, quantity);
    setCart(updated);
  }, []);

  const remove = useCallback(async (item_id) => {
    const updated = await removeItem(item_id);
    setCart(updated);
  }, []);

  const clear = useCallback(async () => {
    await clearCart();
    setCart((prev) => prev ? { ...prev, items: [], total: "0.00" } : prev);
  }, []);

  const itemCount = cart?.items?.reduce((sum, i) => sum + i.quantity, 0) ?? 0;

  return (
    <CartContext.Provider value={{ cart, add, update, remove, clear, refresh, itemCount }}>
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
