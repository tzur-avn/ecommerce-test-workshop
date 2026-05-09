import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { fetchProduct } from "../api/products";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function ProductDetail() {
  const { id } = useParams();
  const { user } = useAuth();
  const { add } = useCart();
  const navigate = useNavigate();

  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [adding, setAdding] = useState(false);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    fetchProduct(id)
      .then(setProduct)
      .catch((err) => {
        if (err.response?.status === 404) setError("Product not found.");
        else setError("Failed to load product.");
      })
      .finally(() => setLoading(false));
  }, [id]);

  async function handleAddToCart() {
    if (!user) {
      navigate("/login");
      return;
    }
    setAdding(true);
    try {
      await add(product.id, 1);
      setAdded(true);
      setTimeout(() => setAdded(false), 2000);
    } finally {
      setAdding(false);
    }
  }

  if (loading) return <p style={styles.info}>Loading…</p>;
  if (error) return <p style={styles.error}>{error}</p>;
  if (!product) return null;

  const inStock = product.stock_qty > 0;

  return (
    <div style={styles.page}>
      <button onClick={() => navigate(-1)} style={styles.back}>
        ← Back
      </button>

      <div style={styles.layout}>
        <div style={styles.imgWrap}>
          {product.image_url ? (
            <img src={product.image_url} alt={product.name} style={styles.img} />
          ) : (
            <div style={styles.imgPlaceholder}>
              <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="#d2d2d7" strokeWidth="1.2">
                <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" />
                <polyline points="21 15 16 10 5 21" />
              </svg>
            </div>
          )}
        </div>

        <div style={styles.infoCol}>
          {product.category && <p style={styles.category}>{product.category}</p>}
          <h1 style={styles.name}>{product.name}</h1>
          <p style={styles.price}>${Number(product.price).toFixed(2)}</p>
          <p style={inStock ? styles.inStock : styles.outOfStock}>
            {inStock ? `In stock — ${product.stock_qty} available` : "Currently unavailable"}
          </p>

          {product.description && (
            <p style={styles.description}>{product.description}</p>
          )}

          <button
            onClick={handleAddToCart}
            disabled={!inStock || adding}
            style={inStock ? styles.addBtn : styles.addBtnDisabled}
          >
            {adding ? "Adding…" : added ? "Added ✓" : "Add to Bag"}
          </button>

          {added && (
            <Link to="/cart" style={styles.viewCartLink}>View Bag →</Link>
          )}
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { maxWidth: "1000px", margin: "0 auto", padding: "32px 22px 60px" },
  back: {
    background: "none",
    border: "none",
    cursor: "pointer",
    fontSize: "15px",
    // Darker than brand #0071e3 — on the grey page background that lighter blue
    // doesn't quite hit WCAG AA contrast (4.5:1).
    color: "#005ec4",
    marginBottom: "28px",
    padding: 0,
    fontWeight: 400,
  },
  layout: { display: "flex", gap: "48px", flexWrap: "wrap", alignItems: "flex-start" },
  imgWrap: {
    flex: "0 0 420px",
    maxWidth: "100%",
    height: "420px",
    background: "#fff",
    borderRadius: "18px",
    overflow: "hidden",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "24px",
  },
  img: { width: "100%", height: "100%", objectFit: "contain" },
  imgPlaceholder: { display: "flex", alignItems: "center", justifyContent: "center" },
  infoCol: { flex: 1, display: "flex", flexDirection: "column", gap: "12px", minWidth: "260px" },
  category: { margin: 0, fontSize: "13px", color: "#005ec4", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600 },
  name: { margin: 0, fontSize: "32px", fontWeight: 700, letterSpacing: "-0.3px", lineHeight: 1.1 },
  price: { margin: 0, fontSize: "21px", color: "#1d1d1f", fontWeight: 400 },
  inStock: { margin: 0, fontSize: "14px", color: "#0d6c2c" },
  outOfStock: { margin: 0, fontSize: "14px", color: "#ff3b30" },
  description: { margin: "8px 0 0", lineHeight: 1.6, color: "#6e6e73", fontSize: "15px" },
  addBtn: {
    marginTop: "12px",
    padding: "14px 24px",
    background: "#0071e3",
    color: "#fff",
    border: "none",
    borderRadius: "980px",
    fontSize: "17px",
    cursor: "pointer",
    fontWeight: 500,
    alignSelf: "flex-start",
  },
  addBtnDisabled: {
    marginTop: "12px",
    padding: "14px 24px",
    background: "#e8e8ed",
    color: "#aeaeb2",
    border: "none",
    borderRadius: "980px",
    fontSize: "17px",
    cursor: "not-allowed",
    fontWeight: 500,
    alignSelf: "flex-start",
  },
  viewCartLink: { color: "#0071e3", fontWeight: 500, fontSize: "15px" },
  error: { color: "#ff3b30", padding: "2rem 22px" },
  info: { color: "#6e6e73", padding: "2rem 22px" },
};
