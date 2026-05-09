import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useCart } from "../context/CartContext";

export default function Cart() {
  const { cart, update, remove, clear, itemCount } = useCart();
  const navigate = useNavigate();
  const [clearing, setClearing] = useState(false);

  if (!cart) return <p style={styles.info}>Loading…</p>;

  if (itemCount === 0) {
    return (
      <div style={styles.page}>
        <h1 style={styles.heading}>Your Bag</h1>
        <div style={styles.emptyBox}>
          <p style={styles.emptyText}>Your bag is empty.</p>
          <Link to="/" style={styles.shopBtn}>Continue Shopping</Link>
        </div>
      </div>
    );
  }

  async function handleQtyChange(item_id, value) {
    const qty = parseInt(value, 10);
    if (qty >= 1) await update(item_id, qty);
  }

  async function handleClear() {
    setClearing(true);
    await clear();
    setClearing(false);
  }

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>Your Bag</h1>

      <div style={styles.layout}>
        <div style={styles.itemsList}>
          {cart.items.map((item) => (
            <div key={item.id} style={styles.row}>
              <div style={styles.imgWrap}>
                {item.product.image_url ? (
                  <img src={item.product.image_url} alt={item.product.name} style={styles.img} />
                ) : (
                  <div style={styles.imgPlaceholder} />
                )}
              </div>

              <div style={styles.rowInfo}>
                <Link to={`/product/${item.product_id}`} style={styles.productName}>
                  {item.product.name}
                </Link>
                <p style={styles.unitPrice}>${Number(item.product.price).toFixed(2)} each</p>
              </div>

              <div style={styles.rowControls}>
                <input
                  type="number"
                  min={1}
                  max={item.product.stock_qty}
                  value={item.quantity}
                  onChange={(e) => handleQtyChange(item.id, e.target.value)}
                  style={styles.qtyInput}
                />
                <button onClick={() => remove(item.id)} style={styles.removeBtn}>Remove</button>
              </div>

              <p style={styles.lineTotal}>
                ${(Number(item.product.price) * item.quantity).toFixed(2)}
              </p>
            </div>
          ))}
        </div>

        <div style={styles.summary}>
          <h2 style={styles.summaryTitle}>Order Summary</h2>
          <div style={styles.summaryRow}>
            <span style={styles.summaryLabel}>Items ({itemCount})</span>
            <span>${Number(cart.total).toFixed(2)}</span>
          </div>
          <hr style={styles.divider} />
          <div style={styles.totalRow}>
            <span>Total</span>
            <span>${Number(cart.total).toFixed(2)}</span>
          </div>

          <button onClick={() => navigate("/checkout")} style={styles.checkoutBtn}>
            Check Out
          </button>
          <button onClick={handleClear} disabled={clearing} style={styles.clearBtn}>
            {clearing ? "Clearing…" : "Clear Bag"}
          </button>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { maxWidth: "1100px", margin: "0 auto", padding: "40px 22px 60px" },
  heading: { fontSize: "40px", fontWeight: 700, letterSpacing: "-0.4px", marginBottom: "32px" },
  emptyBox: { background: "#fff", borderRadius: "18px", padding: "48px 32px", textAlign: "center", boxShadow: "0 2px 20px rgba(0,0,0,0.08)" },
  emptyText: { fontSize: "19px", color: "#6e6e73", marginBottom: "24px" },
  shopBtn: { display: "inline-block", padding: "12px 24px", background: "#0071e3", color: "#fff", borderRadius: "980px", fontSize: "15px", fontWeight: 500 },
  layout: { display: "flex", gap: "24px", alignItems: "flex-start", flexWrap: "wrap" },
  itemsList: { flex: 1, display: "flex", flexDirection: "column", gap: "12px", minWidth: "300px" },
  row: {
    display: "flex",
    alignItems: "center",
    gap: "16px",
    padding: "20px",
    background: "#fff",
    borderRadius: "18px",
    boxShadow: "0 2px 12px rgba(0,0,0,0.06)",
    flexWrap: "wrap",
  },
  imgWrap: { width: "80px", height: "80px", flexShrink: 0, background: "#f5f5f7", borderRadius: "12px", overflow: "hidden" },
  img: { width: "100%", height: "100%", objectFit: "contain" },
  imgPlaceholder: { width: "100%", height: "100%", background: "#e8e8ed" },
  rowInfo: { flex: 1 },
  productName: { fontWeight: 500, color: "#1d1d1f", fontSize: "15px" },
  unitPrice: { margin: "4px 0 0", fontSize: "13px", color: "#6e6e73" },
  rowControls: { display: "flex", alignItems: "center", gap: "10px" },
  qtyInput: {
    width: "60px",
    padding: "6px 10px",
    background: "#e8e8ed",
    border: "none",
    borderRadius: "8px",
    textAlign: "center",
    fontSize: "15px",
    color: "#1d1d1f",
    outline: "none",
  },
  removeBtn: { background: "none", border: "none", color: "#0071e3", cursor: "pointer", fontSize: "13px", fontWeight: 500 },
  lineTotal: { fontWeight: 600, minWidth: "70px", textAlign: "right", margin: 0, fontSize: "15px" },
  summary: {
    width: "280px",
    flexShrink: 0,
    background: "#fff",
    borderRadius: "18px",
    padding: "24px",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
    display: "flex",
    flexDirection: "column",
    gap: "14px",
  },
  summaryTitle: { margin: 0, fontSize: "19px", fontWeight: 600 },
  summaryRow: { display: "flex", justifyContent: "space-between", fontSize: "15px", color: "#1d1d1f" },
  summaryLabel: { color: "#6e6e73" },
  divider: { border: "none", borderTop: "1px solid #d2d2d7", margin: 0 },
  totalRow: { display: "flex", justifyContent: "space-between", fontSize: "17px", fontWeight: 700 },
  checkoutBtn: { padding: "14px", background: "#0071e3", color: "#fff", border: "none", borderRadius: "980px", fontSize: "17px", cursor: "pointer", fontWeight: 500, textAlign: "center" },
  clearBtn: { padding: "12px", background: "none", border: "1.5px solid #d2d2d7", borderRadius: "980px", fontSize: "14px", cursor: "pointer", color: "#6e6e73", fontWeight: 400 },
  info: { color: "#6e6e73", padding: "2rem 22px" },
};
