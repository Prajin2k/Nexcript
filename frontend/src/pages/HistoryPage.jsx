import MoreDocuments from "../components/MoreDocuments";
import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Link } from "react-router-dom";
import {fetchHistory} from "../services/api";

function HistoryPage() {
  const [pdfs, setPdfs] = useState([]);

  useEffect(() => {
    let active = true;

    const fetchPDFs = async () => {
      try {
        const response = await fetchHistory();
        if (active) setPdfs(response);
      } catch {
        if (active) toast.error("Failed to load history");
      }
    };

    fetchPDFs();

    return () => {
      active = false;
    };
  }, []);

  return (
    <div>
      <h1 className="mb-4">Uploaded PDFs</h1>
      <MoreDocuments items={pdfs} setItems={setPdfs}/>
      <div className="row">
        {pdfs.map((pdf) => (
          <div className="col-md-4 mb-4" key={pdf._id}>
            <div className="card shadow border-0">
              <div className="card-body">
                <h5 className="card-title">{pdf.title}</h5>
                <p className="text-muted">PDF Document</p>
                <Link
                  to={`/summary/${pdf._id}`}
                  className="btn btn-primary btn-sm me-2"
                >
                  Summary
                </Link>
                <Link
                  to={`/quiz/${pdf._id}`}
                  className="btn btn-success btn-sm me-2"
                >
                  Quiz
                </Link>
                <Link
                  to={`/chat/${pdf._id}`}
                  className="btn btn-dark btn-sm"
                >
                  Chat
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export default HistoryPage;
