import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useCart } from "../context/CartContext";

export default function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount } = useCart();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  function handleLogout() {
    logout();
    navigate("/");
  }

  // Active-link styling: combine base style with active style when path matches
  const linkStyle = (path) => ({
    ...styles.link,
    ...(pathname === path ? styles.linkActive : {}),
  });

  const cartStyle = {
    ...styles.cartLink,
    ...(pathname === "/cart" ? styles.linkActive : {}),
  };

  return (
    <nav style={styles.nav}>
      <div style={styles.inner}>
        <Link to="/" style={styles.brand}>Store</Link>

        <div style={styles.right}>
          {user ? (
            <>
              {user.is_admin && (
                <Link to="/admin/products" style={linkStyle("/admin/products")}>Admin</Link>
              )}
              <Link to="/orders" style={linkStyle("/orders")}>My Orders</Link>
              <button onClick={handleLogout} style={styles.linkBtn}>Sign Out</button>
            </>
          ) : (
            <>
              <Link to="/login" style={linkStyle("/login")}>Sign In</Link>
              <Link to="/register" style={linkStyle("/register")}>Register</Link>
            </>
          )}
          <Link to="/cart" style={cartStyle} aria-label={`Cart${itemCount > 0 ? ` (${itemCount} item${itemCount === 1 ? "" : "s"})` : ""}`}>
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
              <circle cx="9" cy="21" r="1" /><circle cx="20" cy="21" r="1" />
              <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
            </svg>
            {itemCount > 0 && <span style={styles.badge}>{itemCount}</span>}
          </Link>
        </div>
      </div>
    </nav>
  );
}

const styles = {
  nav: {
    position: "sticky",
    top: 0,
    zIndex: 100,
    background: "rgba(255,255,255,0.85)",
    backdropFilter: "blur(20px) saturate(180%)",
    WebkitBackdropFilter: "blur(20px) saturate(180%)",
    borderBottom: "1px solid rgba(0,0,0,0.08)",
  },
  inner: {
    maxWidth: "1200px",
    margin: "0 auto",
    padding: "0 22px",
    height: "52px",
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    fontSize: "20px",
    fontWeight: 700,
    color: "#1d1d1f",
    letterSpacing: "-0.3px",
  },
  right: {
    display: "flex",
    alignItems: "center",
    gap: "24px",
  },
  link: {
    fontSize: "14px",
    color: "#1d1d1f",
    fontWeight: 400,
  },
  linkActive: {
    color: "#0071e3",
    fontWeight: 500,
  },
  linkBtn: {
    background: "none",
    border: "none",
    fontSize: "14px",
    color: "#1d1d1f",
    cursor: "pointer",
    padding: 0,
    fontWeight: 400,
  },
  cartLink: {
    position: "relative",
    color: "#1d1d1f",
    display: "flex",
    alignItems: "center",
  },
  badge: {
    position: "absolute",
    top: "-7px",
    right: "-9px",
    background: "#0071e3",
    color: "#fff",
    borderRadius: "980px",
    fontSize: "10px",
    fontWeight: 600,
    minWidth: "16px",
    height: "16px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "0 4px",
  },
};
