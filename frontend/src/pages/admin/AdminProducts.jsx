import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { deleteProduct, fetchAdminProducts, updateProduct } from "../../api/products";

export default function AdminProducts() {
  const navigate = useNavigate();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyId, setBusyId] = useState(null);

  async function load() {
    setLoading(true);
    try {
      const { items } = await fetchAdminProducts();
      setProducts(items);
    } catch {
      setError("Failed to load products.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { load(); }, []);

  async function handleSoftDelete(id) {
    if (!window.confirm("Soft-delete this product? It will be hidden from the public catalog. You can restore it later.")) return;
    setBusyId(id);
    try {
      const updated = await deleteProduct(id);
      setProducts((prev) => prev.map((p) => p.id === id ? updated : p));
    } finally {
      setBusyId(null);
    }
  }

  async function handleRestore(id) {
    setBusyId(id);
    try {
      const updated = await updateProduct(id, { is_active: true });
      setProducts((prev) => prev.map((p) => p.id === id ? updated : p));
    } finally {
      setBusyId(null);
    }
  }

  if (loading) return <p style={styles.info}>Loading…</p>;
  if (error) return <p style={styles.error}>{error}</p>;

  return (
    <div style={styles.page}>
      <div style={styles.header}>
        <h1 style={styles.heading}>Manage Products</h1>
        <button onClick={() => navigate("/admin/products/new")} style={styles.newBtn}>+ New Product</button>
      </div>

      <div style={styles.tableWrap}>
        <table style={styles.table}>
          <thead>
            <tr>
              <th style={styles.th}></th>
              <th style={styles.th}>Name</th>
              <th style={styles.th}>Category</th>
              <th style={styles.thNum}>Price</th>
              <th style={styles.thNum}>Stock</th>
              <th style={styles.th}>Status</th>
              <th style={styles.thActions}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {products.map((p) => (
              <tr key={p.id} style={p.is_active ? styles.row : styles.rowInactive}>
                <td style={styles.td}>
                  <div style={styles.thumbWrap}>
                    {p.image_url ? <img src={p.image_url} alt="" style={styles.thumb} /> : <div style={styles.thumbPlaceholder} />}
                  </div>
                </td>
                <td style={styles.td}>
                  <div style={styles.name}>{p.name}</div>
                  <div style={styles.id}>#{p.id}</div>
                </td>
                <td style={styles.td}>{p.category ?? "—"}</td>
                <td style={styles.tdNum}>${Number(p.price).toFixed(2)}</td>
                <td style={styles.tdNum}>{p.stock_qty}</td>
                <td style={styles.td}>
                  {p.is_active ? (
                    <span style={styles.badgeActive}>Active</span>
                  ) : (
                    <span style={styles.badgeInactive}>Inactive</span>
                  )}
                </td>
                <td style={styles.tdActions}>
                  <Link to={`/admin/products/${p.id}/edit`} style={styles.editBtn}>Edit</Link>
                  {p.is_active ? (
                    <button
                      onClick={() => handleSoftDelete(p.id)}
                      disabled={busyId === p.id}
                      style={styles.deleteBtn}
                    >
                      {busyId === p.id ? "…" : "Delete"}
                    </button>
                  ) : (
                    <button
                      onClick={() => handleRestore(p.id)}
                      disabled={busyId === p.id}
                      style={styles.restoreBtn}
                    >
                      {busyId === p.id ? "…" : "Restore"}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

const styles = {
  page: { maxWidth: "1100px", margin: "0 auto", padding: "40px 22px 60px" },
  header: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", flexWrap: "wrap", gap: "12px" },
  heading: { fontSize: "32px", fontWeight: 700, letterSpacing: "-0.4px", margin: 0 },
  newBtn: { padding: "10px 22px", background: "#0071e3", color: "#fff", border: "none", borderRadius: "980px", fontSize: "15px", cursor: "pointer", fontWeight: 500 },
  tableWrap: { background: "#fff", borderRadius: "18px", overflow: "auto", boxShadow: "0 2px 20px rgba(0,0,0,0.08)" },
  table: { width: "100%", borderCollapse: "collapse", fontSize: "14px" },
  th: { textAlign: "left", padding: "14px 16px", borderBottom: "1px solid #f0f0f0", fontWeight: 600, color: "#6e6e73", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.04em" },
  thNum: { textAlign: "right", padding: "14px 16px", borderBottom: "1px solid #f0f0f0", fontWeight: 600, color: "#6e6e73", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.04em" },
  thActions: { textAlign: "right", padding: "14px 16px", borderBottom: "1px solid #f0f0f0", fontWeight: 600, color: "#6e6e73", fontSize: "12px", textTransform: "uppercase", letterSpacing: "0.04em" },
  row: { borderBottom: "1px solid #f5f5f7" },
  rowInactive: { borderBottom: "1px solid #f5f5f7", opacity: 0.55 },
  td: { padding: "12px 16px", verticalAlign: "middle" },
  tdNum: { padding: "12px 16px", verticalAlign: "middle", textAlign: "right", fontVariantNumeric: "tabular-nums" },
  tdActions: { padding: "12px 16px", verticalAlign: "middle", textAlign: "right", whiteSpace: "nowrap" },
  thumbWrap: { width: "44px", height: "44px", borderRadius: "8px", background: "#f5f5f7", overflow: "hidden", display: "flex", alignItems: "center", justifyContent: "center" },
  thumb: { width: "100%", height: "100%", objectFit: "cover" },
  thumbPlaceholder: { width: "100%", height: "100%", background: "#e8e8ed" },
  name: { fontWeight: 500, color: "#1d1d1f" },
  id: { color: "#aeaeb2", fontSize: "12px" },
  badgeActive: { background: "rgba(26, 138, 60, 0.12)", color: "#1a8a3c", padding: "3px 10px", borderRadius: "980px", fontSize: "12px", fontWeight: 600 },
  badgeInactive: { background: "rgba(110, 110, 115, 0.12)", color: "#6e6e73", padding: "3px 10px", borderRadius: "980px", fontSize: "12px", fontWeight: 600 },
  editBtn: { color: "#0071e3", fontSize: "14px", fontWeight: 500, marginRight: "12px", textDecoration: "none" },
  deleteBtn: { background: "none", border: "none", color: "#ff3b30", cursor: "pointer", fontSize: "14px", fontWeight: 500, padding: 0 },
  restoreBtn: { background: "none", border: "none", color: "#1a8a3c", cursor: "pointer", fontSize: "14px", fontWeight: 500, padding: 0 },
  info: { color: "#6e6e73", padding: "2rem 22px" },
  error: { color: "#ff3b30", padding: "2rem 22px" },
};
