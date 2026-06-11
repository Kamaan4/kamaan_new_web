import React from "react";
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

/**
 * Landing route for /app. Plain employees land on their personal "Your work" hub;
 * admins and managers land on the company Dashboard.
 */
export default function AppIndexRedirect() {
  const { user, hasPermission } = useAuth();
  const isSlimEmployee =
    user?.role === "USER" &&
    !hasPermission("projects.manage") &&
    !hasPermission("requests.triage") &&
    !hasPermission("tasks.assign") &&
    !hasPermission("admin.users");
  return <Navigate to={isSlimEmployee ? "/app/your-work" : "/app/dashboard"} replace />;
}
