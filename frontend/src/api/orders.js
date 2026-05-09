import client from "./client";

export async function checkout(shipping_address) {
  const { data } = await client.post("/orders", { shipping_address });
  return data; // OrderResponse
}

export async function fetchOrders() {
  const { data } = await client.get("/orders");
  return data; // { items, total }
}

export async function fetchOrder(id) {
  const { data } = await client.get(`/orders/${id}`);
  return data; // OrderResponse
}
