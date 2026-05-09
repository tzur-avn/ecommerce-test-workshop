import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchCategories, fetchProducts } from "../api/products";

const LIMIT = 20;

export default function Home() {
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [categories, setCategories] = useState([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [skip, setSkip] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [hoveredId, setHoveredId] = useState(null);

  useEffect(() => {
    fetchCategories().then(setCategories).catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    setError("");
    fetchProducts({ search, category, skip, limit: LIMIT })
      .then(({ items, total }) => {
        setProducts(items);
        setTotal(total);
      })
      .catch(() => setError("Failed to load products."))
      .finally(() => setLoading(false));
  }, [search, category, skip]);

  function handleSearch(e) {
    setSearch(e.target.value);
    setSkip(0);
  }

  function handleCategory(e) {
    setCategory(e.target.value);
    setSkip(0);
  }

  const totalPages = Math.ceil(total / LIMIT);
  const currentPage = Math.floor(skip / LIMIT) + 1;

  return (
    <div style={styles.page}>
      <div style={styles.hero}>
        <h1 style={styles.heroTitle}>Shop the latest.</h1>
        <p style={styles.heroSub}>Discover products curated just for you.</p>
      </div>

      <div style={styles.filters}>
        <input
          type="search"
          placeholder="Search products…"
          value={search}
          onChange={handleSearch}
          style={styles.searchInput}
        />
        <select value={category} onChange={handleCategory} style={styles.select} aria-label="Filter by category">
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>

      {error && <p style={styles.error}>{error}</p>}

      {loading ? (
        <p style={styles.info}>Loading…</p>
      ) : products.length === 0 ? (
        <p style={styles.info}>No products found.</p>
      ) : (
        <>
          <div style={styles.grid}>
            {products.map((p) => (
              <Link
                to={`/product/${p.id}`}
                key={p.id}
                style={{
                  ...styles.card,
                  ...(hoveredId === p.id ? styles.cardHover : {}),
                }}
                onMouseEnter={() => setHoveredId(p.id)}
                onMouseLeave={() => setHoveredId(null)}
              >
                <div style={styles.imgWrap}>
                  {p.image_url ? (
                    <img src={p.image_url} alt={p.name} style={styles.img} />
                  ) : (
                    <div style={styles.imgPlaceholder}>
                      <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#d2d2d7" strokeWidth="1.5">
                        <rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    </div>
                  )}
                </div>
                <div style={styles.cardBody}>
                  {p.category && <span style={styles.category}>{p.category}</span>}
                  <p style={styles.name}>{p.name}</p>
                  <p style={styles.price}>${Number(p.price).toFixed(2)}</p>
                  <p style={p.stock_qty > 0 ? styles.inStock : styles.outOfStock}>
                    {p.stock_qty > 0 ? "In stock" : "Out of stock"}
                  </p>
                </div>
              </Link>
            ))}
          </div>

          {totalPages > 1 && (
            <div style={styles.pagination}>
              <button
                disabled={currentPage === 1}
                onClick={() => setSkip(skip - LIMIT)}
                style={currentPage === 1 ? styles.pageBtnDisabled : styles.pageBtn}
              >
                ← Prev
              </button>
              <span style={styles.pageInfo}>Page {currentPage} of {totalPages}</span>
              <button
                disabled={currentPage === totalPages}
                onClick={() => setSkip(skip + LIMIT)}
                style={currentPage === totalPages ? styles.pageBtnDisabled : styles.pageBtn}
              >
                Next →
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}

const styles = {
  page: { maxWidth: "1200px", margin: "0 auto", padding: "0 22px 60px" },
  hero: { padding: "60px 0 36px", textAlign: "center" },
  heroTitle: { fontSize: "48px", fontWeight: 700, letterSpacing: "-0.5px", color: "#1d1d1f", marginBottom: "10px" },
  heroSub: { fontSize: "19px", color: "#6e6e73", fontWeight: 400 },
  filters: { display: "flex", gap: "10px", marginBottom: "32px", flexWrap: "wrap" },
  searchInput: {
    flex: "1",
    minWidth: "200px",
    padding: "10px 18px",
    background: "#e8e8ed",
    border: "none",
    borderRadius: "980px",
    fontSize: "15px",
    color: "#1d1d1f",
    outline: "none",
  },
  select: {
    padding: "10px 18px",
    background: "#e8e8ed",
    border: "none",
    borderRadius: "980px",
    fontSize: "15px",
    color: "#1d1d1f",
    outline: "none",
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
    gap: "20px",
  },
  card: {
    textDecoration: "none",
    color: "inherit",
    background: "#fff",
    borderRadius: "18px",
    overflow: "hidden",
    display: "flex",
    flexDirection: "column",
    boxShadow: "0 2px 20px rgba(0,0,0,0.08)",
    transition: "transform 0.2s ease, box-shadow 0.2s ease",
  },
  cardHover: {
    transform: "translateY(-4px)",
    boxShadow: "0 8px 30px rgba(0,0,0,0.13)",
  },
  imgWrap: {
    height: "240px",
    overflow: "hidden",
    background: "#f5f5f7",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px",
  },
  img: { width: "100%", height: "100%", objectFit: "contain" },
  imgPlaceholder: { display: "flex", alignItems: "center", justifyContent: "center" },
  cardBody: { padding: "16px 20px 20px", display: "flex", flexDirection: "column", gap: "4px" },
  category: { fontSize: "11px", color: "#0071e3", textTransform: "uppercase", letterSpacing: "0.06em", fontWeight: 600 },
  name: { fontWeight: 500, margin: 0, fontSize: "17px", color: "#1d1d1f" },
  price: { margin: 0, fontSize: "17px", color: "#1d1d1f" },
  inStock: { margin: 0, fontSize: "12px", color: "#0d6c2c" },
  outOfStock: { margin: 0, fontSize: "12px", color: "#c62828" },
  pagination: { display: "flex", alignItems: "center", justifyContent: "center", gap: "16px", marginTop: "48px" },
  pageBtn: {
    padding: "10px 22px",
    background: "#0071e3",
    color: "#fff",
    border: "none",
    borderRadius: "980px",
    fontSize: "15px",
    cursor: "pointer",
    fontWeight: 500,
  },
  pageBtnDisabled: {
    padding: "10px 22px",
    background: "#e8e8ed",
    color: "#aeaeb2",
    border: "none",
    borderRadius: "980px",
    fontSize: "15px",
    cursor: "not-allowed",
    fontWeight: 500,
  },
  pageInfo: { fontSize: "15px", color: "#6e6e73" },
  error: { color: "#c62828", padding: "1rem 0" },
  info: { color: "#6e6e73", padding: "2rem 0", fontSize: "17px" },
};
