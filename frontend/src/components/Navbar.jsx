import {cache} from "../services/queries";
import { Link, useNavigate } from "react-router-dom";
import { FaBars, FaMoon, FaSun } from "react-icons/fa";
import { useTheme } from "../context/ThemeContext";
import BrandLogo from "./BrandLogo";
import {toast} from "react-toastify";
import API, { clearApiCache } from "../services/api";

function Navbar({ setSidebarOpen }) {
  const navigate = useNavigate();
  const { darkMode, toggleTheme } = useTheme();

  let userInfo;
  try {
    userInfo = JSON.parse(localStorage.getItem("userInfo"));
  } catch {
    userInfo = null;
  }

  const logoutHandler = () => {
    const token=localStorage.getItem("token");
    if(token) API.post("/auth/logout",{}, {headers:{Authorization:"Bearer "+token},timeout:5000}).catch(()=>toast.warning("Signed out locally. Server logout could not be confirmed."));
    clearApiCache();cache.clear();
    localStorage.removeItem("token");
    localStorage.removeItem("userInfo");
    navigate("/login", { replace: true });
  };

  return (
    <nav
      className="navbar navbar-expand-lg px-4"
      style={{
        background: "var(--nx-nav-bg)",
        backdropFilter: "blur(12px)",
        borderRadius: "20px",
        border: "1px solid var(--nx-border)",
        color: "var(--nx-text)",
      }}
    >
      <div className="container-fluid px-lg-4 px-2">
        {/* LOGO */}
        <div className="d-flex align-items-center gap-3">
          <button
            type="button"
            className="btn d-md-none"
            aria-label="Open menu"
            onClick={() => setSidebarOpen(true)}
            style={{
              borderRadius: "12px",
              width: "45px",
              height: "45px",
              border: "1px solid var(--nx-border)",
              background: "var(--nx-input-bg)",
              color: "var(--nx-text)",
              backdropFilter: "blur(10px)",
            }}
          >
            <FaBars />
          </button>

          <Link className="navbar-brand fw-bold mb-0 d-inline-flex align-items-center" to="/dashboard">
            <BrandLogo variant="compact" size="sm" animated />
          </Link>
        </div>

        {/* RIGHT SIDE */}
        <div className="d-flex flex-column flex-md-row align-items-start align-items-md-center justify-content-end ms-auto gap-2 gap-md-3 mt-2 mt-md-0">
          <button
            type="button"
            className="btn btn-sm d-inline-flex align-items-center gap-2"
            aria-label="Toggle theme"
            onClick={toggleTheme}
            style={{
              background: "var(--nx-btn-secondary-bg)",
              color: "var(--nx-btn-secondary-text)",
              border: "1px solid var(--nx-border)",
              borderRadius: "12px",
              padding: "8px 14px",
              fontWeight: "600",
            }}
          >
            {darkMode ? <FaSun /> : <FaMoon />}
            <span>{darkMode ? "Light" : "Dark"}</span>
          </button>

          {!userInfo ? (
            <>
              <Link
                to="/login"
                className="btn me-2"
                style={{
                  background: "linear-gradient(90deg,#38bdf8,#2563eb)",
                  color: "white",
                  border: "none",
                  borderRadius: "12px",
                  fontWeight: "600",
                }}
              >
                Login
              </Link>
              <Link to="/register" className="btn btn-primary">
                Register
              </Link>
            </>
          ) : (
            <>
              <span
                style={{
                  fontSize: "14px",
                  wordBreak: "break-word",
                  color: "var(--nx-text)",
                }}
              >
                Welcome, {userInfo.name}
              </span>

              <button
                type="button"
                className="btn"
                style={{
                  background: "linear-gradient(90deg,#ef4444,#dc2626)",
                  color: "white",
                  border: "none",
                  borderRadius: "12px",
                  fontWeight: "600",
                }}
                onClick={logoutHandler}
              >
                Logout
              </button>
            </>
          )}
        </div>
      </div>
    </nav>
  );
}

export default Navbar;
