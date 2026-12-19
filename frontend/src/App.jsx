import {QueryClientProvider} from "@tanstack/react-query";import {cache} from "./services/queries";
import AppRoutes from "./routes/AppRoutes";
import ErrorBoundary from "./components/ErrorBoundary";

export default function App() {
  return (
    <ErrorBoundary>
      <QueryClientProvider client={cache}><AppRoutes /></QueryClientProvider>
    </ErrorBoundary>
  );
}
