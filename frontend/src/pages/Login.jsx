import { lazy, Suspense, useLayoutEffect, useState } from 'react';
import { toast } from "react-toastify";
import { Link, useNavigate } from 'react-router-dom';
import BrandLogo from "../components/BrandLogo";
import AttributionFooter from "../components/AttributionFooter";
import { loginUser } from "../services/authService";

const DeferredToastContainer = lazy(() => import("../components/DeferredToastContainer"));
export default function Login() {

  const navigate = useNavigate();

  useLayoutEffect(() => {
    const robotsMeta = document.querySelector('meta[name="robots"]');
    if (robotsMeta) {
      robotsMeta.setAttribute("content", "noindex, nofollow");
    }
  }, []);

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e) => {
  e.preventDefault();
  if (submitting) return;

  try {
    setSubmitting(true);
    const data = await loginUser(formData);

    window.dispatchEvent(new Event("session-ended"));
    localStorage.setItem("token", data.token);

    localStorage.setItem(
      "userInfo",
      JSON.stringify(data.user)
    );

    toast.success(
  "Login Successful 🚀",
  {
    style: {
      background: "#0f172a",
      color: "white",
      border: "1px solid rgba(56,189,248,0.25)",
      borderRadius: "12px",
      padding: "14px",
    },
  }
);

    navigate("/dashboard", { replace: true });
  } catch (error) {
    toast.error(
  error.response?.data?.message || "Login failed. Please try again.",
  {
    style: {
      background: "#0f172a",
      color: "white",
      border: "1px solid rgba(239,68,68,0.25)",
      borderRadius: "12px",
      padding: "14px",
    },
  }
);
  } finally {
    setSubmitting(false);
  }
};
  return (

    <div className="auth-wrapper d-flex align-items-center justify-content-center p-4">

      <div className="container">

        <div className="auth-card row overflow-hidden shadow-lg">

          {/* LEFT SIDE */}

          <div className="col-lg-6 left-side text-white p-5 d-flex flex-column justify-content-center">

            <div className="mb-4">
              <BrandLogo variant="full" size="xl" badge darkSurface animated />
            </div>

            <p className="brand-text fs-5 mt-2">
              AI Research and Document Intelligence Assistant — upload study
              materials, generate summaries, quizzes, flashcards and learn
              smarter with AI.
            </p>

            <div className="glass-card p-4 mt-5 w-75">

              <h2 className="text-info fw-bold">
                Nexcript AI
              </h2>

              <p className="text-light mb-0">
                Your intelligent document companion.
              </p>

            </div>

          </div>

          {/* RIGHT SIDE */}

          <div

  className="col-lg-6 text-white p-5 d-flex flex-column justify-content-center"

  style={{

    background:
      "rgba(15,23,42,0.72)",

    backdropFilter:
      "blur(18px)",

    borderLeft:
      "1px solid rgba(255,255,255,0.08)",

    position: "relative",
  }}
>

            <div className="d-lg-none mb-4">
              <BrandLogo variant="full" size="md" badge darkSurface animated={false} />
            </div>

            <h2 className="fw-bold display-6 mb-2">
              Welcome Back
            </h2>

            <p className="text-secondary mb-5">
              Login to continue your AI learning journey.
            </p>

            <form onSubmit={handleSubmit}>

              <div className="mb-4">

                <label className="form-label">
                  Email Address
                </label>

                <input
                  type="email"
                  name="email"
                  className="form-control"
                  placeholder="Enter your email"
                  value={formData.email}
                  onChange={handleChange}
                  onFocus={(e) => {

  e.target.style.border =
    "1px solid #38bdf8";

  e.target.style.boxShadow =
    "0 0 15px rgba(56,189,248,0.3)";
}}

onBlur={(e) => {

  e.target.style.border =
    "1px solid rgba(255,255,255,0.08)";

  e.target.style.boxShadow =
    "none";
}}
                  style={{

  background:
    "rgba(255,255,255,0.06)",

  border:
    "1px solid rgba(255,255,255,0.08)",

  color: "white",

  padding: "14px",

  borderRadius: "14px",

  boxShadow:
    "none",
}}
                />

              </div>

              <div className="mb-4">

                <label className="form-label">
                  Password
                </label>

                <input
                  type="password"
                  name="password"
                  className="form-control"
                  placeholder="Enter your password"
                  value={formData.password}
                  onChange={handleChange}
                  onFocus={(e) => {

  e.target.style.border =
    "1px solid #38bdf8";

  e.target.style.boxShadow =
    "0 0 15px rgba(56,189,248,0.3)";
}}

onBlur={(e) => {

  e.target.style.border =
    "1px solid rgba(255,255,255,0.08)";

  e.target.style.boxShadow =
    "none";
}}
                  style={{

  background:
    "rgba(255,255,255,0.06)",

  border:
    "1px solid rgba(255,255,255,0.08)",

  color: "white",

  padding: "14px",

  borderRadius: "14px",

  boxShadow:
    "none",
}}
                />

              </div>

              <button
                type="submit"
                disabled={submitting}
                className="auth-btn w-100"
                style={{

  background:
    "linear-gradient(90deg,#38bdf8,#2563eb)",

  border: "none",

  borderRadius: "14px",

  padding: "14px",

  fontWeight: "700",

  color: "white",

  boxShadow:
    "0 0 25px rgba(56,189,248,0.3)",

  transition: "0.3s",
}}
              >
                Login
              </button>

            </form>

            <p className="text-center text-secondary mt-4">

              Don’t have an account?

              <Link
                to="/register"
                className="text-decoration-none ms-2 text-info"
              >
                Register
              </Link>

            </p>

            <AttributionFooter darkSurface className="mt-4 pt-3 border-top border-secondary border-opacity-25" />

          </div>

        </div>

      </div>

      <Suspense fallback={null}>
        <DeferredToastContainer />
      </Suspense>

    </div>

  );
}