import { useState } from "react";
import { toast } from "react-toastify";
import API from "../services/api";

export default function MoreDocuments({ items, setItems }) {
  const [busy, setBusy] = useState(false);
  if (!items.nextPage) return null;
  async function more() {
    setBusy(true);
    try {
      const page = items.nextPage;
      const { data, headers } = await API.get("/history", { params: { page } });
      const total = Number(headers["x-total-count"]);
      setItems((current) => {
        if (current !== items) return current;
        const all = [
          ...new Map(
            [...current, ...data].map((item) => [item._id, item]),
          ).values(),
        ];
        return Object.assign(all, {
          total,
          nextPage:
            page * Number(headers["x-page-size"]) < total ? page + 1 : null,
        });
      });
    } catch {
      toast.error("Could not load more documents.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <button
      className="btn btn-outline-primary mb-3"
      disabled={busy}
      onClick={more}
    >
      {busy ? "Loading…" : "Load more documents"}
    </button>
  );
}
