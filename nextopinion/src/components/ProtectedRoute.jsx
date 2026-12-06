import React from "react";
import { Navigate, useLocation } from "react-router-dom";
import { getUser } from "../api";

export default function ProtectedRoute({ role, children }) {
  const user = getUser();
  const location = useLocation();
  if (!user?.token) return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  if (role && user.role !== role) return <Navigate to={user.role === "doctor" ? "/doctor" : "/user"} replace />;
  return children;
}
