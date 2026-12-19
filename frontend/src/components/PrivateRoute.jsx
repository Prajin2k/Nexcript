import { Navigate } from "react-router-dom";

import { lazy } from "react";
const ServerState = lazy(() => import("./ServerState"));
function PrivateRoute({ children }) {
  const token = localStorage.getItem("token");
  const userInfo = localStorage.getItem("userInfo");

  return token && userInfo ? (
    <ServerState>{children}</ServerState>
  ) : (
    <Navigate to="/login" replace />
  );
}

export default PrivateRoute;
