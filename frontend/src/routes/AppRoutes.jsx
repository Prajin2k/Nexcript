import { lazy, Suspense } from "react";
import { Navigate, Routes, Route } from "react-router-dom";
import Layout from "../components/Layout";
import PrivateRoute from "../components/PrivateRoute";
import ErrorBoundary from "../components/ErrorBoundary";

const Dashboard = lazy(() => import("../pages/Dashboard"));
const Login = lazy(() => import("../pages/Login"));
const Register = lazy(() => import("../pages/Register"));
const UploadPage = lazy(() => import("../pages/UploadPage"));
const SummaryPage = lazy(() => import("../pages/SummaryPage"));
const QuizPage = lazy(() => import("../pages/QuizPage"));
const ChatPage = lazy(() => import("../pages/ChatPage"));
const FilesPage = lazy(() => import("../pages/FilesPage"));
const PreviewPage = lazy(() => import("../pages/PreviewPage"));
const FlashcardPage = lazy(() => import("../pages/FlashcardPage"));
const SelectFilePage = lazy(() => import("../pages/SelectFilePage"));
const FileDetailsPage = lazy(() => import("../pages/FileDetailsPage"));

const PageLoader = () => (
  <div
    className="d-flex justify-content-center align-items-center"
    style={{ minHeight: "60vh", color: "#cbd5e1" }}
  >
    <div className="spinner-border text-info me-3" role="status" />
    <span>Loading...</span>
  </div>
);

const ProtectedLayoutRoute = ({ children }) => (
  <PrivateRoute>
    <Layout>
      <ErrorBoundary>{children}</ErrorBoundary>
    </Layout>
  </PrivateRoute>
);

export default function AppRoutes() {
  const isAuthenticated =
    Boolean(localStorage.getItem("token")) &&
    Boolean(localStorage.getItem("userInfo"));

  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route
            path="/"
            element={
              isAuthenticated ? (
                <Navigate to="/dashboard" replace />
              ) : (
                <Navigate to="/login" replace />
              )
            }
          />

          <Route
            path="/dashboard"
            element={
              <ProtectedLayoutRoute>
                <Dashboard />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/select-file/:feature"
            element={
              <ProtectedLayoutRoute>
                <SelectFilePage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/upload"
            element={
              <ProtectedLayoutRoute>
                <UploadPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/summary/:id"
            element={
              <ProtectedLayoutRoute>
                <SummaryPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/quiz/:id"
            element={
              <ProtectedLayoutRoute>
                <QuizPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/chat/:id"
            element={
              <ProtectedLayoutRoute>
                <ChatPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/files"
            element={
              <ProtectedLayoutRoute>
                <FilesPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/preview/:id"
            element={
              <ProtectedLayoutRoute>
                <PreviewPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/flashcards/:id"
            element={
              <ProtectedLayoutRoute>
                <FlashcardPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route
            path="/file/:id"
            element={
              <ProtectedLayoutRoute>
                <FileDetailsPage />
              </ProtectedLayoutRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}
