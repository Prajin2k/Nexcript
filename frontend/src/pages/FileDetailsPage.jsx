import { useEffect, useState }
from "react";

import API from "../services/api";
import { BrandLoader } from "../components/BrandLogo";
import { toast } from "react-toastify";

import {
  useParams,
  useNavigate,
} from "react-router-dom";

function FileDetailsPage() {

  const { id } =
    useParams();

  const navigate =
    useNavigate();

  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const fetchFile = async () => {
      try {
        setLoading(true);
        setError("");
        if(!/^[a-f0-9]{24}$/i.test(id)) {setFile(null);return;}
        const {data}=await API.get(`/documents/${id}`);
        setFile(data);
      } catch (err) {
        const msg = err.response?.data?.message || "Failed to load file details";
        setError(msg);
        toast.error(msg);
      } finally {
        setLoading(false);
      }
    };

    fetchFile();
  }, [id]);

  const state=file?.processing?.state;
  const busy=["queued","running"].includes(state);
  const indexing=["queued","running"].includes(file?.indexing?.state);
  const blocked=["failed","empty","cancelled"].includes(state);
  const [pollError,setPollError]=useState(false);
  useEffect(()=>{
    if((!busy&&!indexing)||pollError)return;
    let active=true,timer,tries=0;
    const poll=async()=>{
      try{
        const {data}=await API.get(`/documents/${id}/status`);
        if(!active)return;
        setFile(old=>({...old,...data}));
        if(++tries>=90)setPollError(true);
        else if([data.processing.state,data.indexing?.state].some(s=>["queued","running"].includes(s)))timer=setTimeout(poll,5000);
      }catch{if(active)setPollError(true);}
    };
    timer=setTimeout(poll,2000);
    return ()=>{active=false;clearTimeout(timer);};
  },[id,busy,indexing,pollError]);
  const change=async action=>{
    try{
      const {data}=await API.post(`/documents/${id}/${action}`);
      setFile(old=>({...old,[action==="reindex"||indexing?"indexing":"processing"]:data}));
      setPollError(false);
    }catch{toast.error("Could not change processing. Check the document again.");}
  };

  if (loading) {
    return (
      <BrandLoader label="Loading file details..." minHeight="40vh" />
    );
  }

  if (error || !file) {
    return (
      <div className="container py-5 text-center" style={{ color: "var(--nx-text)" }}>
        <h3 className="mb-3">{error || "Document not found"}</h3>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => navigate("/files")}
        >
          Back to Files
        </button>
      </div>
    );
  }

  return (

    <div className="container py-4">
      <button className="btn btn-primary float-end" onClick={()=>navigate("/workspace/"+id)}>Open workspace</button>

      <button
        className="btn mb-4 back-btn nx-back-btn"

        onClick={() =>
          navigate(-1)
        }
      >

        ← Back

      </button>

     <div
  className="p-4 p-md-5 nx-card"
  style={{

    borderRadius: "28px",

    backdropFilter:
      "blur(18px)",

    boxShadow:
      "0 20px 60px rgba(0,0,0,0.22)",
    minHeight: "85vh",
    overflow: "hidden",
  }}
>

  {/* HEADER */}

  <div className="text-center mb-5">

    <div
      style={{
        fontSize: "80px",
      }}
    >

      📄

    </div>

    <h1
      className="fw-bold mt-3"
      style={{

        fontSize:
          "clamp(2rem,5vw,3rem)",

        background:
          "linear-gradient(90deg,#38bdf8,#2563eb)",

        WebkitBackgroundClip:
          "text",

        WebkitTextFillColor:
          "transparent",
      }}
    >

      {file.title}

    </h1>

    <p
      style={{
        color: "#cbd5e1",
      }}
    >

      {!busy&&!blocked&&"Select an AI feature to continue"}

    </p>

  </div>

  <div role="status" aria-live="polite" className="mb-3">
    {busy && <p>Processing · {file.processing.stage} {file.processing.totalPages && `${file.processing.visited??0} / ${file.processing.totalPages} pages checked`}</p>}
    {indexing && <p>Preparing document search {file.indexing.total ? `${file.indexing.done??0} / ${file.indexing.total} sections` : "…"}</p>}
    {file.indexing?.state==="ready"&&<p>Document search ready</p>}
    {file.indexing?.state==="failed"&&<p>Search indexing failed. You can retry.</p>}
    {file.canIndex&&!busy&&!blocked&&!indexing&&<button className="btn btn-outline-primary" onClick={()=>change("reindex")}>{file.indexing?.state==="ready"?"Rebuild search index":"Index document"}</button>}
    {(busy||indexing) && <button className="btn btn-outline-secondary" onClick={()=>change("cancel")}>Cancel processing</button>}
    {pollError && (busy||indexing) && <button className="btn btn-primary" onClick={()=>setPollError(false)}>Resume status checks</button>}
    {blocked && <><p>{file.processing.reason||`Processing ${state}`}</p><button className="btn btn-primary" onClick={()=>change("retry")}>Retry processing</button></>}
    {file.processing?.coverage!=null&&<p>Readable pages · {file.processing.coverage}% {file.processing.ocrPages>0&&` · OCR on ${file.processing.ocrPages} pages`}</p>}
    {file.processing?.warnings?.map(w=><p key={w}>{w}</p>)}
    {(busy||blocked)&&<button className="btn btn-link" onClick={()=>navigate(`/preview/${id}`)}>Preview original</button>}
  </div>
  {/* ACTION CARDS */}

  <div hidden={busy||blocked} className={busy||blocked?"d-none":"row g-4"}>

    {/* PREVIEW */}

    <div className="col-md-6">

      <div
        onClick={() =>
          navigate(
            `/preview/${file._id}`
          )
        }

        style={{

          background:
            "rgba(15,23,42,0.85)",

          border:
            "1px solid rgba(56,189,248,0.15)",

          borderRadius: "22px",

          padding: "32px",

          cursor: "pointer",

          transition: "0.3s",
        }}

        onMouseEnter={(e) => {

          e.currentTarget.style.transform =
            "translateY(-8px)";
        }}

        onMouseLeave={(e) => {

          e.currentTarget.style.transform =
            "translateY(0px)";
        }}
      >

       <h2
  style={{
    color: "#38bdf8",
    fontWeight: "700",
  }}
>
  👁 Preview
</h2>

        <p
  className="mt-3"
  style={{
    color: "#cbd5e1",
    fontSize: "1rem",
    lineHeight: "1.7",
  }}
>

          Open and preview
          uploaded document

        </p>

      </div>

    </div>

    {/* SUMMARY */}

    <div className="col-md-6">

      <div
        onClick={() =>
          navigate(
            `/summary/${file._id}`
          )
        }

        style={{

          background:
             "rgba(15,23,42,0.85)",

          border:
          "1px solid rgba(56,189,248,0.12)",

          borderRadius: "22px",

          padding: "32px",

          cursor: "pointer",

          transition: "0.3s",
        }}

        onMouseEnter={(e) => {

          e.currentTarget.style.transform =
            "translateY(-8px)";
        }}

        onMouseLeave={(e) => {

          e.currentTarget.style.transform =
            "translateY(0px)";
        }}
      >

        <h2
  style={{
    color: "#4ade80",
    fontWeight: "700",
  }}
>
  📝 AI Summary
</h2>

        <p
  className="mt-3"
  style={{
    color: "#cbd5e1",
    fontSize: "1rem",
    lineHeight: "1.7",
  }}
>

          Generate concise AI
          summaries instantly

        </p>

      </div>

    </div>

    {/* QUIZ */}

    <div className="col-md-6">

      <div
        onClick={() =>
          navigate(
            `/quiz/${file._id}`
          )
        }

        style={{

          background:
            "rgba(15,23,42,0.85)",

          border:
          "1px solid rgba(56,189,248,0.12)",

          borderRadius: "22px",

          padding: "32px",

          cursor: "pointer",

          transition: "0.3s",
        }}

        onMouseEnter={(e) => {

          e.currentTarget.style.transform =
            "translateY(-8px)";
        }}

        onMouseLeave={(e) => {

          e.currentTarget.style.transform =
            "translateY(0px)";
        }}
      >

        <h2>❓ AI Quiz</h2>

        <p
  className="mt-3"
  style={{
    color: "#cbd5e1",
    fontSize: "1rem",
    lineHeight: "1.7",
  }}
>

          Test knowledge with
          AI-generated MCQs

        </p>

      </div>

    </div>

    {/* CHAT */}

    <div className="col-md-6">

      <div
        onClick={() =>
          navigate(
            `/chat/${file._id}`
          )
        }

        style={{

          background:
            "rgba(15,23,42,0.85)",

          border:
          "1px solid rgba(56,189,248,0.12)",

          borderRadius: "22px",

          padding: "32px",

          cursor: "pointer",

          transition: "0.3s",
        }}

        onMouseEnter={(e) => {

          e.currentTarget.style.transform =
            "translateY(-8px)";
        }}

        onMouseLeave={(e) => {

          e.currentTarget.style.transform =
            "translateY(0px)";
        }}
      >

       <h2
  style={{
    color: "#c084fc",
    fontWeight: "700",
  }}
>
  💬 AI Chat
</h2>

        <p
  className="mt-3"
  style={{
    color: "#cbd5e1",
    fontSize: "1rem",
    lineHeight: "1.7",
  }}
>

          Ask questions directly
          from uploaded files

              </p>
              

      </div>

          </div>
          
{/* FLASHCARDS */}

<div className="col-md-6">

  <div
    onClick={() =>
      navigate(
        `/flashcards/${file._id}`
      )
    }

    style={{

      background:
        "rgba(15,23,42,0.85)",

      border:
        "1px solid rgba(56,189,248,0.12)",

      borderRadius: "22px",

      padding: "32px",

      cursor: "pointer",

      transition: "0.3s",
    }}

    onMouseEnter={(e) => {

      e.currentTarget.style.transform =
        "translateY(-8px)";
    }}

    onMouseLeave={(e) => {

      e.currentTarget.style.transform =
        "translateY(0px)";
    }}
  >

    <h2
      style={{
        color: "#facc15",
        fontWeight: "700",
      }}
    >
      🧠 AI Flashcards
    </h2>

    <p
      className="mt-3"
      style={{
        color: "#cbd5e1",
        fontSize: "1rem",
        lineHeight: "1.7",
      }}
    >

      Study quickly with
      AI-generated flashcards

    </p>

  </div>

</div>
  </div>

</div>

    </div>
  );
}

export default FileDetailsPage;