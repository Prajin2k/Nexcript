import { QueryClient, useQuery } from "@tanstack/react-query";
import API from "./api";
export const cache = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 15000,
      gcTime: 60000,
      retry: false,
      refetchOnWindowFocus: false,
    },
  },
});
export function useRead(path, options = {}) {
  return useQuery({
    queryKey: [path],
    queryFn: async ({ signal }) => (await API.get(path, { signal })).data,
    ...options,
  });
}
export async function update(method, path, data) {
  const result = await API.request({ url: path, method, data });
  if (path.startsWith("/documents/")) await cache.invalidateQueries();
  else if (path.startsWith("/learning/exams/")) {
    cache.setQueryData([path], result.data);
    if (result.data.state === "graded")
      await cache.invalidateQueries({ queryKey: ["/learning/dashboard"] });
  } else
    await cache.invalidateQueries({
      predicate: (q) =>
        String(q.queryKey[0]).startsWith(
          path.startsWith("/learning/") ? "/learning/" : "/workspace/",
        ),
    });
  return result.data;
}
window.addEventListener("session-ended", () => cache.clear());
window.addEventListener("storage", (e) => {
  if (e.key === "token" && e.oldValue !== e.newValue) {
    cache.clear();
    window.location.reload();
  }
});
