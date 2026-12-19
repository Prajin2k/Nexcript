import { QueryClientProvider } from "@tanstack/react-query";
import { cache } from "../services/queries";
export default function ServerState({ children }) {
  return <QueryClientProvider client={cache}>{children}</QueryClientProvider>;
}
