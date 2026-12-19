import { Link, useLocation } from "react-router-dom";
import Navbar from "./Navbar";
import BrandLogo from "./BrandLogo";
import AttributionFooter from "./AttributionFooter";
import { lazy, Suspense, useLayoutEffect, useState } from "react";

const DeferredToastContainer = lazy(() => import("./DeferredToastContainer"));

function Layout({ children }) {
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useLayoutEffect(() => {
    const robotsMeta = document.querySelector('meta[name="robots"]');
    if (robotsMeta) {
      robotsMeta.setAttribute("content", "noindex, nofollow");
    }
  }, []);

  const menuItems = [
    { name: "Dashboard", path: "/dashboard" },
    { name: "Upload", path: "/upload" },
    { name: "Files", path: "/files" },
    {name:"Library",path:"/library"},
    {name:"Research",path:"/research"},
    {name:"Learning",path:"/learn"},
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
          <Link to="/dashboard" className="text-decoration-none mb-4 d-inline-block">
            <BrandLogo variant="full" size="md" animated />
          </Link>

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
          <div className="mt-auto pt-3" style={{ color: "var(--nx-subtle)", borderTop: "1px solid var(--nx-border)" }}>
            <small className="d-block mb-1">Nexcript — AI Document Intelligence</small>
            <AttributionFooter className="text-start" />
          </div>
        </div>

        {/* MAIN CONTENT */}
        <div
          className="flex-grow-1 p-4 d-flex flex-column"
          style={{
            minWidth:0,background: "var(--nx-bg)",
            color: "var(--nx-text)",
            minHeight: "100vh",
          }}
        >
          <Navbar setSidebarOpen={setSidebarOpen} />
          <div className="mt-4 flex-grow-1">{children}</div>
          <AttributionFooter className="mt-5 pt-3" />
          <Suspense fallback={null}>
            <DeferredToastContainer />
          </Suspense>
        </div>
      </div>
    </div>
  );
}

export default Layout;
