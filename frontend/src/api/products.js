import client from "./client";

export async function fetchProducts({ search = "", category = "", skip = 0, limit = 20 } = {}) {
  const params = { skip, limit };
  if (search) params.search = search;
  if (category) params.category = category;
  const { data } = await client.get("/products", { params });
  return data; // { items, total }
}

export async function fetchCategories() {
  const { data } = await client.get("/products/categories");
  return data; // string[]
}

export async function fetchProduct(id) {
  const { data } = await client.get(`/products/${id}`);
  return data;
}

// ---------------------------------------------------------------------------
// Admin-only — require Bearer token of a user with is_admin=true
// ---------------------------------------------------------------------------

export async function fetchAdminProducts() {
  const { data } = await client.get("/products/admin");
  return data; // { items: ProductAdminDetail[], total }
}

export async function createProduct(payload) {
  const { data } = await client.post("/products", payload);
  return data; // ProductAdminDetail
}

export async function updateProduct(id, payload) {
  const { data } = await client.patch(`/products/${id}`, payload);
  return data; // ProductAdminDetail
}

export async function deleteProduct(id) {
  const { data } = await client.delete(`/products/${id}`);
  return data; // ProductAdminDetail (soft-deleted, is_active=false)
}
