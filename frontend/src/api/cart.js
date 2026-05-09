import client from "./client";

export async function fetchCart() {
  const { data } = await client.get("/cart");
  return data; // { id, items, total }
}

export async function addItem(product_id, quantity = 1) {
  const { data } = await client.post("/cart/items", { product_id, quantity });
  return data;
}

export async function updateItem(item_id, quantity) {
  const { data } = await client.patch(`/cart/items/${item_id}`, { quantity });
  return data;
}

export async function removeItem(item_id) {
  const { data } = await client.delete(`/cart/items/${item_id}`);
  return data;
}

export async function clearCart() {
  await client.delete("/cart");
}
