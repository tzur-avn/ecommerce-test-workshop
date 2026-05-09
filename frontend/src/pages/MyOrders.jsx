import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { fetchOrders } from "../api/orders";
import { useAuth } from "../context/AuthContext";

const STATUS_LABEL = {
  pending: "Pending",
  paid: "Paid",
  shipped: "Shipped",
  delivered: "Delivered",
  cancelled: "Cancelled",
};

const STATUS_COLOR = {
  pending: "#b45309",
  paid: "#0071e3",
  shipped: "#6d28d9",
  delivered: "#1a8a3c",
  cancelled: "#ff3b30",
};

export default function MyOrders() {
  const { user, isLoading } = useAuth();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // Wait for AuthContext to settle. On hard navigation (e.g. typing /orders into the URL bar),
    // `user` starts as `undefined` while the silent refresh is in flight. Without this guard
    // we'd flash a redirect to /login even for authenticated users.
    if (isLoading) return;
    if (!user) {
      navigate("/login");
      return;
    }
    fetchOrders()
      .then(({ items }) => setOrders(items))
      .catch(() => setError("Failed to load orders."))
      .finally(() => setLoading(false));
  }, [user, isLoading, navigate]);

  if (loading) return <p style={styles.info}>Loading…</p>;
  if (error) return <p style={styles.error}>{error}</p>;

  return (
    <div style={styles.page}>
      <h1 style={styles.heading}>My Orders</h1>

      {orders.length === 0 ? (
        <div style={styles.emptyBox}>
          <p style={styles.emptyText}>You haven't placed any orders yet.</p>
          <Link to="/" style={styles.shopBtn}>Start Shopping</Link>
        </div>
      ) : (
        <div style={styles.list}>
          {orders.map((order) => (
            <div key={order.id} style={styles.card}>
              <div style={styles.cardHeader}>
                <div style={styles.cardHeaderLeft}>
                  <span style={styles.orderId}>Order #{order.id}</span>
                  <span style={styles.date}>
                    {new Date(order.created_at).toLocaleDateString(undefined, {
                      year: "numeric", month: "short", day: "numeric",
                    })}
                  </span>
                </div>
                <span style={{ ...styles.badge, color: STATUS_COLOR[order.status] ?? "#1d1d1f" }}>
                  {STATUS_LABEL[order.status] ?? order.status}
                </span>
              </div>

              <div style={styles.items}>
                {order.items.map((item) => (
                  <div key={item.id} style={styles.itemRow}>
                    <Link to={`/product/${item.product_id}`} style={styles.productLink}>
                      Product #{item.product_id}
                    </Link>
                    <span style={styles.itemMeta}>
                      × {item.quantity} · ${(Number(item.unit_price) * item.quantity).toFixed(2)}
                    </span>
                  </div>
                ))}
              </div>

              <div style={styles.cardFooter}>
                <span style={styles.total}>Total: ${Number(order.total_price).toFixed(2)}</span>
                <Link to={`/order/${order.id}`} style={styles.detailLink}>View Details →</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

const styles = {
  page: { maxWidth: "780px", margin: "0 auto", padding: "40px 22px 60px" },
  heading: { fontSize: "40px", fontWeight: 700, letterSpacing: "-0.4px", marginBottom: "32px" },
  list: { display: "flex", flexDirection: "column", gap: "16px" },
  card: {
    background: "#fff",
    borderRadius: "18px",
    overflow: "hidden",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
  },
  cardHeader: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "16px 24px",
    borderBottom: "1px solid #f5f5f7",
    background: "#fafafa",
  },
  cardHeaderLeft: { display: "flex", alignItems: "center", gap: "12px" },
  orderId: { fontWeight: 700, fontSize: "15px" },
  date: { fontSize: "13px", color: "#6e6e73" },
  badge: { fontSize: "12px", fontWeight: 700, textTransform: "uppercase", letterSpacing: "0.05em" },
  items: { padding: "16px 24px", display: "flex", flexDirection: "column", gap: "8px" },
  itemRow: { display: "flex", justifyContent: "space-between", fontSize: "14px" },
  productLink: { color: "#0071e3", fontWeight: 500 },
  itemMeta: { color: "#6e6e73" },
  cardFooter: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    padding: "14px 24px",
    borderTop: "1px solid #f5f5f7",
  },
  total: { fontWeight: 700, fontSize: "15px" },
  detailLink: { fontSize: "14px", color: "#0071e3", fontWeight: 500 },
  emptyBox: { background: "#fff", borderRadius: "18px", padding: "48px 32px", textAlign: "center", boxShadow: "0 2px 20px rgba(0,0,0,0.08)" },
  emptyText: { fontSize: "19px", color: "#6e6e73", marginBottom: "24px" },
  shopBtn: { display: "inline-block", padding: "12px 24px", background: "#0071e3", color: "#fff", borderRadius: "980px", fontSize: "15px", fontWeight: 500 },
  info: { color: "#6e6e73", padding: "2rem 22px" },
  error: { color: "#ff3b30", padding: "2rem 22px" },
};
