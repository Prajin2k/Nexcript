import { lazy, Suspense } from "react";
import { Navigate, Routes, Route } from "react-router-dom";
import Layout from "../components/Layout";
import PrivateRoute from "../components/PrivateRoute";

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

export default function AppRoutes() {
  const isAuthenticated =
    Boolean(localStorage.getItem("token")) &&
    Boolean(localStorage.getItem("userInfo"));

  return (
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
            <PrivateRoute>
              <Layout>
                <Dashboard />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/select-file/:feature"
          element={
            <PrivateRoute>
              <SelectFilePage />
            </PrivateRoute>
          }
        />
        <Route
          path="/upload"
          element={
            <PrivateRoute>
              <Layout>
                <UploadPage />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/summary/:id"
          element={
            <PrivateRoute>
              <Layout>
                <SummaryPage />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/quiz/:id"
          element={
            <PrivateRoute>
              <Layout>
                <QuizPage />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/chat/:id"
          element={
            <PrivateRoute>
              <Layout>
                <ChatPage />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/files"
          element={
            <PrivateRoute>
              <Layout>
                <FilesPage />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/preview/:id"
          element={
            <PrivateRoute>
              <Layout>
                <PreviewPage />
              </Layout>
            </PrivateRoute>
          }
        />
        <Route
          path="/flashcards/:id"
          element={
            <PrivateRoute>
              <FlashcardPage />
            </PrivateRoute>
          }
        />
        <Route
          path="/file/:id"
          element={
            <PrivateRoute>
              <FileDetailsPage />
            </PrivateRoute>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
}
