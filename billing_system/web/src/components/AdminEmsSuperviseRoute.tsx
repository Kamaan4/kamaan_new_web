import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/** Only company OWNER or ADMIN may open EMS supervision (team agent activity). */
export default function AdminEmsSuperviseRoute({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const role = user?.role?.toUpperCase();
  if (role !== "OWNER" && role !== "ADMIN") {
    return <Navigate to="/app/ems" replace />;
  }
  return <>{children}</>;
}
