import { Link, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import { useState } from "react";

function Layout({ children }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const menuItems = [
    { name: "Dashboard", path: "/dashboard" },
    { name: "Upload", path: "/upload" },
    { name: "Files", path: "/files" },
  ];

  return (
    <div className="container-fluid px-lg-4 px-2">
      <div className="d-flex">
        {sidebarOpen && (
          <div
            onClick={() => setSidebarOpen(false)}
            style={{
              position: "fixed",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              background: "rgba(0,0,0,0.4)",
              zIndex: 999,
            }}
          />
        )}

        {/* SIDEBAR */}
        <div
          className={`sidebar-container flex-column p-4 ${
            sidebarOpen ? "sidebar-open" : "sidebar-close"
          }`}
          style={{
            background: "var(--nx-sidebar-bg)",
            backdropFilter: "blur(12px)",
            borderRight: "1px solid var(--nx-border)",
            minHeight: "100vh",
          }}
        >
          {/* LOGO */}
          <h2 className="fw-bold mb-2">
            <span
              style={{
                background: "linear-gradient(90deg,#38bdf8,#2563eb)",
                WebkitBackgroundClip: "text",
                WebkitTextFillColor: "transparent",
                fontSize: "clamp(1.4rem,4vw,2rem)",
              }}
            >
              Nexcript
            </span>
          </h2>
          <p className="mb-4" style={{ color: "var(--nx-subtle)", fontSize: "0.78rem" }}>
            Beyond reading. Into understanding.
          </p>

          {/* MENU */}
          <ul className="nav flex-column">
            {menuItems.map((item, index) => (
              <li className="nav-item mb-3" key={index}>
                <Link
                  to={item.path}
                  onClick={() => setSidebarOpen(false)}
                  className="nav-link fw-semibold"
                  style={{
                    borderRadius: "10px",
                    padding: "16px 18px",
                    transition: "0.3s",
                    color:
                      location.pathname === item.path
                        ? "white"
                        : "var(--nx-nav-link)",
                    background:
                      location.pathname === item.path
                        ? "linear-gradient(90deg,#38bdf8,#2563eb)"
                        : "transparent",
                    boxShadow:
                      location.pathname === item.path
                        ? "0 4px 15px rgba(37,99,235,0.3)"
                        : "none",
                  }}
                >
                  {item.name}
                </Link>
              </li>
            ))}
          </ul>

          {/* FOOTER */}
          <div className="mt-auto" style={{ color: "var(--nx-subtle)" }}>
            <small>Nexcript — AI Document Intelligence</small>
          </div>
        </div>

        {/* MAIN CONTENT */}
        <div
          className="flex-grow-1 p-4"
          style={{
            background: "var(--nx-bg)",
            backgroundSize: "cover",
            backgroundAttachment: "fixed",
            color: "var(--nx-text)",
            minHeight: "100vh",
          }}
        >
          <Navbar setSidebarOpen={setSidebarOpen} />
          <div className="mt-4">{children}</div>
        </div>
      </div>
    </div>
  );
}

export default Layout;
