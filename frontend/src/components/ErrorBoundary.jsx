import React from "react";

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, errorMessage: "" };
  }

  static getDerivedStateFromError(error) {
    return {
      hasError: true,
      errorMessage: error?.message || "An unexpected error occurred.",
    };
  }

  componentDidCatch(error) {
    if (import.meta.env.DEV) {
      console.error("UI ErrorBoundary caught:", error?.message);
    }
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: "" });
    if (typeof this.props.onRetry === "function") {
      this.props.onRetry();
    } else {
      window.location.reload();
    }
  };

  handleGoDashboard = () => {
    this.setState({ hasError: false, errorMessage: "" });
    window.location.assign("/dashboard");
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="d-flex align-items-center justify-content-center p-4"
          style={{
            minHeight: "100vh",
            background: "var(--nx-bg)",
            color: "var(--nx-text)",
          }}
        >
          <div
            className="p-4 p-md-5 text-center nx-card"
            style={{
              maxWidth: "520px",
              width: "100%",
              borderRadius: "24px",
              boxShadow: "0 20px 50px rgba(0,0,0,0.25)",
            }}
          >
            <h2 className="fw-bold mb-3" style={{ color: "#f87171" }}>
              Something went wrong
            </h2>
            <p className="mb-4" style={{ color: "var(--nx-muted)" }}>
              {this.state.errorMessage.includes("dynamically imported module") ||
              this.state.errorMessage.includes("ChunkLoadError")
                ? "A new version of Nexcript was deployed. Please retry to load the latest page."
                : "We encountered an unexpected display error. You can retry or return to the dashboard."}
            </p>
            <div className="d-flex justify-content-center gap-3 flex-wrap">
              <button
                type="button"
                className="btn"
                onClick={this.handleRetry}
                style={{
                  background: "linear-gradient(90deg,#38bdf8,#2563eb)",
                  color: "white",
                  border: "none",
                  borderRadius: "12px",
                  padding: "10px 20px",
                  fontWeight: "600",
                }}
              >
                Retry
              </button>
              <button
                type="button"
                className="btn"
                onClick={this.handleGoDashboard}
                style={{
                  background: "#1e293b",
                  color: "white",
                  border: "1px solid rgba(255,255,255,0.15)",
                  borderRadius: "12px",
                  padding: "10px 20px",
                  fontWeight: "600",
                }}
              >
                Return to Dashboard
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;
