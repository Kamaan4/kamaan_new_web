import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Landing route for /app. Plain employees land on their personal "Your work" hub;
 * sales-only accounts land on the Sales cockpit; admins and managers land on the
 * company Dashboard.
 */
export default function AppIndexRedirect() {
  const { user, hasPermission } = useAuth();
  const isSlimEmployee =
    user?.role === "USER" &&
    !hasPermission("projects.manage") &&
    !hasPermission("requests.triage") &&
    !hasPermission("tasks.assign") &&
    !hasPermission("admin.users");
  if (!isSlimEmployee) return <Navigate to="/app/dashboard" replace />;
  // A sales-only account has no task hub; send it straight to the cockpit.
  if (!hasPermission("tasks.view") && hasPermission("sales.cockpit")) return <Navigate to="/app/sales" replace />;
  return <Navigate to="/app/your-work" replace />;
}
