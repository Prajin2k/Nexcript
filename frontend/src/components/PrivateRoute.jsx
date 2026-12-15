import { Navigate } from "react-router-dom";

function PrivateRoute({ children }) {
  const token = localStorage.getItem("token");
  const userInfo = localStorage.getItem("userInfo");

  return token && userInfo ? children : <Navigate to="/login" replace />;
}

export default PrivateRoute;
