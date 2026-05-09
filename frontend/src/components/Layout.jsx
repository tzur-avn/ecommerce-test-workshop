import Navbar from "./Navbar";

export default function Layout({ children }) {
  return (
    <div style={{ minHeight: "100vh", background: "#f5f5f7" }}>
      <Navbar />
      <main>{children}</main>
    </div>
  );
}
