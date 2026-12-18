import { lazy, Suspense } from "react";
import AppRoutes from "./routes/AppRoutes";
import ErrorBoundary from "./components/ErrorBoundary";

const DeferredToastContainer = lazy(() =>
  import("./components/DeferredToastContainer")
);

export default function App() {
  return (
    <ErrorBoundary>
      <AppRoutes />
      <Suspense fallback={null}>
        <DeferredToastContainer />
      </Suspense>
    </ErrorBoundary>
  );
}
