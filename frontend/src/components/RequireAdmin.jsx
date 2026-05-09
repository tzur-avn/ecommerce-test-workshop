import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Route guard for admin-only pages.
 *
 * Behaviour:
 *  - While auth state is loading (`user === undefined`), render nothing — avoid a flicker
 *    where a logged-in admin would briefly bounce to /login on hard refresh.
 *  - If no user, redirect to /login.
 *  - If logged in but not admin, redirect to / (silently — admins are rare; we don't show a 403 page).
 *  - Otherwise render children.
 */
export default function RequireAdmin({ children }) {
  const { user, isLoading } = useAuth();

  if (isLoading) return null;
  if (!user) return <Navigate to="/login" replace />;
  if (!user.is_admin) return <Navigate to="/" replace />;

  return children;
}
