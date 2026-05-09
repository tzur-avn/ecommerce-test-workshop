import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { fetchOrder } from "../api/orders";

const STATUS_LABEL = {
  pending: "Pending",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

export default function OrderConfirmation() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    fetchOrder(id)
      .then(setOrder)
      .catch(() => setError("Order not found."));
  }, [id]);

  if (error) return <p style={styles.error}>{error}</p>;
  if (!order) return <p style={styles.info}>Loading…</p>;

  const addr = order.shipping_address;

  return (
    <div style={styles.page}>
      <div style={styles.successBanner}>
        <div style={styles.checkCircle}>
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <polyline points="20 6 9 17 4 12" />
          </svg>
        </div>
        <div>
          <h1 style={styles.heading}>Thank you for your order.</h1>
          <p style={styles.subheading}>Order #{order.id} · {STATUS_LABEL[order.status]}</p>
        </div>
      </div>

      <div style={styles.layout}>
        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Items Ordered</h2>
          {order.items.map((item) => (
            <div key={item.id} style={styles.itemRow}>
              <span>
                <Link to={`/product/${item.product_id}`} style={styles.productLink}>
                  Product #{item.product_id}
                </Link>
                {" "}× {item.quantity}
              </span>
              <span>${(Number(item.unit_price) * item.quantity).toFixed(2)}</span>
            </div>
          ))}
          <hr style={styles.divider} />
          <div style={styles.totalRow}>
            <span>Total</span>
            <span>${Number(order.total_price).toFixed(2)}</span>
          </div>
        </div>

        <div style={styles.section}>
          <h2 style={styles.sectionTitle}>Shipping To</h2>
          <p style={styles.addrLine}>{addr.full_name}</p>
          <p style={styles.addrLine}>{addr.street}</p>
          <p style={styles.addrLine}>{addr.city}, {addr.state} {addr.postal_code}</p>
          <p style={styles.addrLine}>{addr.country}</p>
        </div>
      </div>

      <div style={styles.actions}>
        <Link to="/orders" style={styles.primaryBtn}>View All Orders</Link>
        <Link to="/" style={styles.secondaryBtn}>Continue Shopping</Link>
      </div>
    </div>
  );
}

const styles = {
  page: { maxWidth: "740px", margin: "0 auto", padding: "40px 22px 60px" },
  successBanner: {
    display: "flex",
    alignItems: "center",
    gap: "20px",
    background: "#fff",
    borderRadius: "18px",
    padding: "28px",
    marginBottom: "24px",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
  },
  checkCircle: {
    width: "52px",
    height: "52px",
    background: "#1a8a3c",
    borderRadius: "50%",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  heading: { margin: 0, fontSize: "22px", fontWeight: 700, letterSpacing: "-0.2px" },
  subheading: { margin: "4px 0 0", color: "#6e6e73", fontSize: "14px" },
  layout: { display: "flex", gap: "20px", flexWrap: "wrap", marginBottom: "24px" },
  section: {
    flex: 1,
    minWidth: "220px",
    background: "#fff",
    borderRadius: "18px",
    padding: "24px",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
  },
  sectionTitle: { fontSize: "15px", fontWeight: 600, marginBottom: "16px", color: "#1d1d1f" },
  itemRow: { display: "flex", justifyContent: "space-between", fontSize: "14px", padding: "6px 0", color: "#1d1d1f" },
  divider: { border: "none", borderTop: "1px solid #d2d2d7", margin: "8px 0" },
  totalRow: { display: "flex", justifyContent: "space-between", fontSize: "15px", fontWeight: 700, padding: "6px 0" },
  productLink: { color: "#0071e3", fontWeight: 500 },
  addrLine: { margin: "0 0 4px", fontSize: "14px", color: "#6e6e73" },
  actions: { display: "flex", gap: "12px", flexWrap: "wrap" },
  primaryBtn: { padding: "12px 22px", background: "#0071e3", color: "#fff", borderRadius: "980px", fontSize: "15px", fontWeight: 500 },
  secondaryBtn: { padding: "12px 22px", border: "1.5px solid #d2d2d7", borderRadius: "980px", color: "#1d1d1f", fontSize: "15px", fontWeight: 500 },
  error: { color: "#ff3b30", padding: "2rem 22px" },
  info: { color: "#6e6e73", padding: "2rem 22px" },
};
