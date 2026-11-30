import { useEffect } from "react";
import { Navigate, Outlet, useLocation } from "react-router-dom";
import { useAuthStore } from "../../stores/authStore";

type AllowedRole = "STUDENT" | "MENTOR" | "ADMIN";

export function ProtectedRoute() {
  return <RoleProtectedRoute requiredRole="STUDENT" />;
}

export function MentorProtectedRoute() {
  return <RoleProtectedRoute requiredRole="MENTOR" />;
}

export function AdminProtectedRoute() {
  return <RoleProtectedRoute requiredRole="ADMIN" />;
}

function RoleProtectedRoute({ requiredRole }: { requiredRole: AllowedRole }) {
  const accessToken = useAuthStore((state) => state.accessToken);
  const user = useAuthStore((state) => state.user);
  const isLoading = useAuthStore((state) => state.isLoading);
  const isHydrated = useAuthStore((state) => state.isHydrated);
  const hydrate = useAuthStore((state) => state.hydrate);
  const signOut = useAuthStore((state) => state.signOut);
  const location = useLocation();

  useEffect(() => {
    if (!isHydrated || (accessToken && !user)) void hydrate();
  }, [accessToken, hydrate, isHydrated, user]);

  // Never redirect a remembered session to /login before it has been checked.
  if (isLoading || (accessToken && (!isHydrated || !user))) {
    return (
      <main className="protected-loading" aria-label="Checking your session">
        <span className="loading-spinner" />
        <span>Checking your session…</span>
      </main>
    );
  }

  if (!accessToken) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }

  if (!user) {
    return <ExpiredSession onExpired={signOut} />;
  }

  if (user.role !== requiredRole) {
    return <RoleMismatch role={user.role} />;
  }

  return <Outlet />;
}

function ExpiredSession({ onExpired }: { onExpired: () => void }) {
  useEffect(() => {
    onExpired();
  }, [onExpired]);

  return <Navigate to="/login" replace state={{ reason: "session" }} />;
}

function RoleMismatch({ role }: { role: AllowedRole }) {
  const destination = role === "ADMIN" ? "/admin" : role === "MENTOR" ? "/mentor" : "/app";
  return <Navigate to={destination} replace state={{ reason: "role" }} />;
}
