import { lazy, Suspense } from "react";
import { Navigate, Routes, Route } from "react-router-dom";
import PrivateRoute from "../components/PrivateRoute";
import ErrorBoundary from "../components/ErrorBoundary";
import { BrandLoader } from "../components/BrandLogo";
import LandingPage from "../pages/LandingPage";

const Layout = lazy(() => import("../components/Layout"));

const Research=lazy(()=>import("../pages/Research"));
const Learning=lazy(()=>import("../pages/Learning"));
const Workspace=lazy(()=>import("../pages/Workspace"));
const Library=lazy(()=>import("../pages/Library"));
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
  <BrandLoader label="Loading Nexcript..." minHeight="60vh" />
);

const ProtectedLayoutRoute = ({ children }) => (
  <PrivateRoute>
    <Layout>
      <ErrorBoundary>{children}</ErrorBoundary>
    </Layout>
  </PrivateRoute>
);

export default function AppRoutes() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PageLoader />}>
        <Routes>
          <Route path="/research" element={<ProtectedLayoutRoute><Research/></ProtectedLayoutRoute>}/>
          <Route path="/learn/:id?" element={<ProtectedLayoutRoute><Learning/></ProtectedLayoutRoute>}/>
          <Route path="/workspace/:id" element={<PrivateRoute><Workspace/></PrivateRoute>}/>
          <Route path="/library" element={<ProtectedLayoutRoute><Library/></ProtectedLayoutRoute>}/>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />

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
