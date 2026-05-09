import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { createProduct, fetchAdminProducts, updateProduct } from "../../api/products";

const EMPTY_FORM = {
  name: "",
  description: "",
  price: "",
  stock_qty: "0",
  image_url: "",
  category: "",
};

/**
 * Shared form for both creating and editing.
 * Mode is determined by the presence of `:id` in the URL.
 */
export default function AdminProductForm() {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();

  const [form, setForm] = useState(EMPTY_FORM);
  const [loading, setLoading] = useState(isEdit);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  // Populate form on edit. We use the admin list endpoint (not GET /products/{id})
  // because the public endpoint hides soft-deleted products and admins need to edit those.
  useEffect(() => {
    if (!isEdit) return;
    fetchAdminProducts()
      .then(({ items }) => {
        const p = items.find((x) => x.id === parseInt(id, 10));
        if (!p) {
          setError("Product not found.");
          return;
        }
        setForm({
          name: p.name ?? "",
          description: p.description ?? "",
          price: String(p.price ?? ""),
          stock_qty: String(p.stock_qty ?? "0"),
          image_url: p.image_url ?? "",
          category: p.category ?? "",
        });
      })
      .catch(() => setError("Failed to load product."))
      .finally(() => setLoading(false));
  }, [id, isEdit]);

  function handleChange(e) {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);

    // Build payload — convert numeric strings, drop blank optionals
    const payload = {
      name: form.name.trim(),
      price: parseFloat(form.price),
      stock_qty: parseInt(form.stock_qty, 10) || 0,
      description: form.description.trim() || null,
      image_url: form.image_url.trim() || null,
      category: form.category.trim() || null,
    };

    try {
      if (isEdit) {
        await updateProduct(id, payload);
      } else {
        await createProduct(payload);
      }
      navigate("/admin/products");
    } catch (err) {
      const detail = err.response?.data?.detail;
      setError(typeof detail === "string" ? detail : "Save failed. Check your inputs.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) return <p style={styles.info}>Loading…</p>;

  return (
    <div style={styles.page}>
      <button onClick={() => navigate("/admin/products")} style={styles.back}>← Back to products</button>
      <h1 style={styles.heading}>{isEdit ? "Edit Product" : "New Product"}</h1>

      <form onSubmit={handleSubmit} style={styles.form}>
        {error && <p style={styles.error}>{error}</p>}

        <Field label="Name" name="name" value={form.name} onChange={handleChange} required />
        <Field label="Description" name="description" value={form.description} onChange={handleChange} multiline />

        <div style={styles.row2}>
          <Field label="Price (USD)" name="price" value={form.price} onChange={handleChange} type="number" step="0.01" min="0.01" required style={{ flex: 1 }} />
          <Field label="Stock quantity" name="stock_qty" value={form.stock_qty} onChange={handleChange} type="number" min="0" style={{ flex: 1 }} />
        </div>

        <Field label="Category" name="category" value={form.category} onChange={handleChange} placeholder="e.g. Electronics" />
        <Field label="Image URL" name="image_url" value={form.image_url} onChange={handleChange} placeholder="https://…" />

        {form.image_url && (
          <div style={styles.preview}>
            <span style={styles.previewLabel}>Preview</span>
            <img src={form.image_url} alt="" style={styles.previewImg} onError={(e) => { e.target.style.display = "none"; }} />
          </div>
        )}

        <button type="submit" disabled={submitting} style={styles.submitBtn}>
          {submitting ? "Saving…" : isEdit ? "Save changes" : "Create product"}
        </button>
      </form>
    </div>
  );
}

function Field({ label, name, value, onChange, multiline, style: extraStyle, ...inputProps }) {
  // Programmatic label-input association via htmlFor/id (axe a11y requirement).
  const id = `product-${name}`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px", ...extraStyle }}>
      <label htmlFor={id} style={styles.label}>{label}</label>
      {multiline ? (
        <textarea
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          rows={3}
          style={{ ...styles.input, fontFamily: "inherit", resize: "vertical" }}
          {...inputProps}
        />
      ) : (
        <input
          id={id}
          name={name}
          value={value}
          onChange={onChange}
          style={styles.input}
          {...inputProps}
        />
      )}
    </div>
  );
}

const styles = {
  page: { maxWidth: "640px", margin: "0 auto", padding: "32px 22px 60px" },
  back: { background: "none", border: "none", cursor: "pointer", fontSize: "15px", color: "#0071e3", marginBottom: "20px", padding: 0, fontWeight: 400 },
  heading: { fontSize: "32px", fontWeight: 700, letterSpacing: "-0.4px", marginBottom: "24px" },
  form: { background: "#fff", borderRadius: "18px", padding: "28px", boxShadow: "0 2px 20px rgba(0,0,0,0.08)", display: "flex", flexDirection: "column", gap: "16px" },
  label: { fontSize: "13px", fontWeight: 500, color: "#1d1d1f" },
  input: { padding: "12px 16px", background: "#f5f5f7", border: "none", borderRadius: "12px", fontSize: "15px", color: "#1d1d1f", outline: "none" },
  row2: { display: "flex", gap: "12px" },
  preview: { display: "flex", flexDirection: "column", gap: "6px" },
  previewLabel: { fontSize: "12px", color: "#6e6e73", textTransform: "uppercase", letterSpacing: "0.04em", fontWeight: 600 },
  previewImg: { maxWidth: "200px", maxHeight: "200px", borderRadius: "12px", objectFit: "cover" },
  submitBtn: { marginTop: "8px", padding: "14px", background: "#0071e3", color: "#fff", border: "none", borderRadius: "980px", fontSize: "17px", cursor: "pointer", fontWeight: 500 },
  error: { color: "#ff3b30", fontSize: "13px", margin: 0 },
  info: { color: "#6e6e73", padding: "2rem 22px" },
};
