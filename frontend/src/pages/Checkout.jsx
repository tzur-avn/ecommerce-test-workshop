import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";
import { checkout } from "../api/orders";

const EMPTY_ADDRESS = {
  full_name: "",
  street: "",
  city: "",
  state: "",
  postal_code: "",
  country: "",
};

export default function Checkout() {
  const { cart, itemCount, refresh } = useCart();
  const navigate = useNavigate();
  const [address, setAddress] = useState(EMPTY_ADDRESS);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!cart || itemCount === 0) {
    return (
      <div style={styles.page}>
        <h1 style={styles.heading}>Checkout</h1>
        <p style={styles.info}>
          Your bag is empty.{" "}
          <button onClick={() => navigate("/")} style={styles.linkBtn}>Shop now</button>
        </p>
      </div>
    );
  }

  function handleChange(e) {
    setAddress((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const order = await checkout(address);
      // The orders endpoint clears the server-side cart on success; pull the empty
      // cart so the navbar badge updates immediately.
      await refresh();
      navigate(`/order/${order.id}`);
    } catch (err) {
      setError(err.response?.data?.detail ?? "Checkout failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Checkout</h1>

      <div style={styles.layout}>
        <form onSubmit={handleSubmit} style={styles.form}>
          <div style={styles.formCard}>
            <h2 style={styles.sectionTitle}>Shipping Address</h2>

            {error && <p style={styles.error}>{error}</p>}

            <Field label="Full Name" name="full_name" value={address.full_name} onChange={handleChange} />
            <Field label="Street Address" name="street" value={address.street} onChange={handleChange} />

            <div style={styles.row2}>
              <Field label="City" name="city" value={address.city} onChange={handleChange} style={{ flex: 1 }} />
              <Field label="State / Province" name="state" value={address.state} onChange={handleChange} style={{ flex: 1 }} />
            </div>

            <div style={styles.row2}>
              <Field label="Postal Code" name="postal_code" value={address.postal_code} onChange={handleChange} style={{ flex: 1 }} />
              <Field label="Country" name="country" value={address.country} onChange={handleChange} style={{ flex: 1 }} />
            </div>
          </div>

          <button type="submit" disabled={submitting} style={styles.submitBtn}>
            {submitting ? "Placing order…" : `Place Order · $${Number(cart.total).toFixed(2)}`}
          </button>
        </form>

        <div style={styles.summary}>
          <h2 style={styles.sectionTitle}>Order Summary</h2>
          {cart.items.map((item) => (
            <div key={item.id} style={styles.summaryItem}>
              <span style={styles.summaryName}>
                {item.product.name}
                <span style={styles.summaryQty}> × {item.quantity}</span>
              </span>
              <span>${(Number(item.product.price) * item.quantity).toFixed(2)}</span>
            </div>
          ))}
          <hr style={styles.divider} />
          <div style={styles.summaryTotal}>
            <span>Total</span>
            <span>${Number(cart.total).toFixed(2)}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Field({ label, name, value, onChange, style: extraStyle }) {
  // Programmatic label-input association via htmlFor/id (axe a11y requirement).
  // Tests still locate inputs by `name`, so test selectors are unaffected.
  const id = `checkout-${name}`;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "6px", ...extraStyle }}>
      <label htmlFor={id} style={styles.label}>{label}</label>
      <input
        id={id}
        name={name}
        value={value}
        onChange={onChange}
        required
        style={styles.input}
      />
    </div>
  );
}

const styles = {
  page: { maxWidth: "1000px", margin: "0 auto", padding: "40px 22px 60px" },
  heading: { fontSize: "40px", fontWeight: 700, letterSpacing: "-0.4px", marginBottom: "32px" },
  layout: { display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" },
  form: { flex: 1, display: "flex", flexDirection: "column", gap: "16px", minWidth: "280px" },
  formCard: {
    background: "#fff",
    borderRadius: "18px",
    padding: "28px",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
    display: "flex",
    flexDirection: "column",
    gap: "16px",
  },
  sectionTitle: { fontSize: "19px", fontWeight: 600, margin: 0 },
  label: { fontSize: "13px", fontWeight: 500, color: "#1d1d1f" },
  input: {
    padding: "12px 16px",
    background: "#f5f5f7",
    border: "none",
    borderRadius: "12px",
    fontSize: "15px",
    color: "#1d1d1f",
    outline: "none",
  },
  row2: { display: "flex", gap: "12px" },
  submitBtn: {
    padding: "16px",
    background: "#0071e3",
    color: "#fff",
    border: "none",
    borderRadius: "980px",
    fontSize: "17px",
    cursor: "pointer",
    fontWeight: 500,
    textAlign: "center",
  },
  summary: {
    width: "280px",
    flexShrink: 0,
    background: "#fff",
    borderRadius: "18px",
    padding: "24px",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
    display: "flex",
    flexDirection: "column",
    gap: "12px",
  },
  summaryItem: { display: "flex", justifyContent: "space-between", fontSize: "14px" },
  summaryName: { color: "#1d1d1f" },
  summaryQty: { color: "#6e6e73" },
  summaryTotal: { display: "flex", justifyContent: "space-between", fontSize: "17px", fontWeight: 700 },
  divider: { border: "none", borderTop: "1px solid #d2d2d7", margin: 0 },
  error: { color: "#ff3b30", fontSize: "13px", margin: 0 },
  info: { color: "#6e6e73", fontSize: "17px" },
  linkBtn: { background: "none", border: "none", color: "#0071e3", fontWeight: 500, cursor: "pointer", padding: 0, fontSize: "inherit" },
};
