import { memo, useState, useEffect, useRef } from "react";
import { toast } from "react-toastify";
import { FaPaperPlane, FaMicrophone } from "react-icons/fa";
import { Link, useNavigate, useParams } from "react-router-dom";
import API from "../services/api";
import ReactMarkdown from "react-markdown";
import BrandLogo from "../components/BrandLogo";

const ChatMessageItem = memo(function ChatMessageItem({ msg }) {
  const isUser = msg.sender === "user";
  return (
    <div
      className={`d-flex mb-3 ${
        isUser ? "justify-content-end" : "justify-content-start"
      }`}
    >
      <div style={{ maxWidth: "75%" }}>
        <div
          style={{
            background: isUser
              ? "linear-gradient(90deg,#38bdf8,#2563eb)"
              : "var(--nx-card-alt)",
            color: isUser ? "white" : "var(--nx-text)",
            padding: "12px",
            borderRadius: "12px",
            boxShadow: "0 2px 5px rgba(0,0,0,0.1)",
          }}
        >
          <ReactMarkdown skipHtml disallowedElements={["img"]}>{msg.text}</ReactMarkdown>
          {msg.mode==="legacy"&&<small>Limited context · no verified references</small>}
          {msg.citations?.map((c,i)=><div key={i} className="mt-2 small">
            <Link to={`/preview/${c.document}${c.page?"?page="+c.page:""}`}>[{i+1}] {c.title}{c.page?` · Page ${c.page}`:""}{c.method==="ocr"?" · OCR":""}</Link>
            <div>{c.excerpt}</div>
          </div>)}
        </div>

        <div
          style={{
            fontSize: "12px",
            marginTop: "5px",
            color: "gray",
            textAlign: isUser ? "right" : "left",
          }}
        >
          {msg.time}
        </div>
      </div>
    </div>
  );
});

function ChatPage() {
  const { id } = useParams();

  const [question, setQuestion] =
    useState("");
  const [listening,
setListening] =
  useState(false);
  const navigate =
  useNavigate();
  const [messages, setMessages] =
    useState([]);

  const [loading, setLoading] =
    useState(false);

  // AUTO SCROLL & TIMER REF
  const chatEndRef = useRef(null);
  const [historyPage,setHistoryPage]=useState(1);
  const [loadingOlder,setLoadingOlder]=useState(false);
  const prepending=useRef(false);
  const typingTimerRef = useRef(null);

  useEffect(() => {
    return () => {
      if (typingTimerRef.current) {
        clearInterval(typingTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    const fetchChatHistory = async () => {
      try {
        const response = await API.get(`/chat/${id}`, {
          signal: controller.signal,
        });
        const last=Math.max(1,Math.ceil(Number(response.headers["x-total-count"]||0)/Number(response.headers["x-page-size"]||20)));
        const {data}=last>1?await API.get(`/chat/${id}`,{params:{page:last},signal:controller.signal}):response;
        setHistoryPage(last);
        setMessages(Array.isArray(data)?data:[]);
      } catch (error) {
        if (error?.name !== "CanceledError" && error?.code !== "ERR_CANCELED") {
          toast.error(error.response?.data?.message || "Failed to load chat history");
        }
      }
    };

    fetchChatHistory();
    return () => controller.abort();
  }, [id]);
  useEffect(() => {

    if(prepending.current){prepending.current=false;return;}
    chatEndRef.current?.scrollIntoView({
      behavior: "smooth",
    });

  }, [messages]);
  const older=async()=>{
    setLoadingOlder(true);
    try{
      const {data}=await API.get(`/chat/${id}`,{params:{page:historyPage-1}});
      prepending.current=true;
      setMessages(current=>[...data,...current]);
      setHistoryPage(historyPage-1);
    }catch{toast.error("Could not load earlier messages.");}
    finally{setLoadingOlder(false);}
  };
  const typeMessage = (fullText, messageId) => {
    if (typingTimerRef.current) {
      clearInterval(typingTimerRef.current);
    }

    const text = typeof fullText === "string" ? fullText : "";
    if (!text) return;

    let index = 0;

    typingTimerRef.current = setInterval(() => {
      index += 1;
      const slice = text.slice(0, index);

      setMessages((prev) =>
        prev.map((msg) =>
          msg._clientId === messageId ? { ...msg, text: slice } : msg
        )
      );

      if (index >= text.length) {
        clearInterval(typingTimerRef.current);
        typingTimerRef.current = null;
      }
    }, 15);
  };

  // SEND QUESTION
  const sendQuestion = async () => {
    if (loading) return;

    if (!question.trim()) {
      toast.warning("Please enter a question");
      return;
    }

    const askedQuestion = question.trim();

    try {
      setLoading(true);
      setQuestion("");

      // USER MESSAGE
      const userMessage = {
        _clientId: `user-${Date.now()}`,
        sender: "user",
        text: askedQuestion,
        time: new Date().toLocaleTimeString(),
      };

      setMessages((prev) => [...prev, userMessage]);

      // API CALL
      const response = await API.post(`/chat/${id}`, {
        question: askedQuestion, requestId:crypto.randomUUID(),
      });

      const answerText = response.data?.answer || "";
      const aiMessageId = `ai-${Date.now()}`;

      // Append placeholder AI message immutably BEFORE starting typing timer
      const aiMessage = {
        _clientId: aiMessageId,mode:response.data.mode,citations:response.data.citations,
        sender: "ai",
        text: "",
        time: new Date().toLocaleTimeString(),
      };

      setMessages((prev) => [...prev, aiMessage]);
      typeMessage(answerText, aiMessageId);
    } catch (error) {
      toast.error(error.response?.data?.message || "Chat Failed");
    } finally {
      setLoading(false);
    }
  };
const startListening = () => {

  const SpeechRecognition =

    window.SpeechRecognition ||

    window.webkitSpeechRecognition;

  if (!SpeechRecognition) {

    toast.error(
      "Speech Recognition not supported"
    );

    return;
  }

  const recognition =
    new SpeechRecognition();

  recognition.lang = "en-US";

  recognition.start();

  setListening(true);

  recognition.onresult =
    (event) => {

      const transcript =

        event.results[0][0]
          .transcript;

      setQuestion(transcript);

      setListening(false);
    };

  recognition.onerror = () => {

    setListening(false);
  };

  recognition.onend = () => {

    setListening(false);
  };
};
  return (

    <div className="container py-4">
<button
  className="btn mb-4 back-btn nx-back-btn"

  onClick={() =>
    navigate(-1)
  }

  style={{
    borderRadius: "10px",

    padding: "10px 18px",

    fontWeight: "600",
  }}
>

  ← Back

</button>
      <h2 className="mb-4 d-flex align-items-center gap-2" style={{ color: "var(--nx-text)" }}>
        <BrandLogo variant="symbol" size="sm" animated={false} />
        <span>Nexcript Document Chat</span>
      </h2>

      {/* CHAT BOX */}

      <div
        className="p-3 nx-card"
        style={{

  height: "500px",

  overflowY: "auto",

  backdropFilter:
    "blur(12px)",

  borderRadius: "20px",
}}
      >

        {historyPage>1 && <button className="btn btn-outline-primary" disabled={loadingOlder} onClick={older}>Earlier messages</button>}
        {messages.map((msg, index) => (
          <ChatMessageItem key={msg._id || index} msg={msg} />
        ))}

        {/* LOADING */}

        {loading && (

          <div className="d-flex align-items-center gap-2 py-2" style={{ color: "var(--nx-muted)" }}>
            <BrandLogo variant="symbol" size="sm" animated scanning iconSize={22} />
            <span>Nexcript is thinking...</span>
          </div>
        )}

        {/* AUTO SCROLL */}

        <div ref={chatEndRef}></div>

      </div>

      {/* INPUT AREA */}

      <div
  className="d-flex mt-3 gap-2"
>

        <input
  type="text"

  className="form-control nx-input"

  placeholder="Ask a question..."

  value={question}

  onChange={(e) =>
    setQuestion(e.target.value)
  }

  onKeyDown={(e) => {

    if (e.key === "Enter") {

      sendQuestion();
    }
  }}

style={{
  borderRadius: "12px",

  padding: "12px",
}}
        />
       <button
  type="button"
  aria-label="Voice input"
  onClick={startListening}

  style={{

    width: "52px",

    height: "52px",

    borderRadius: "50%",

    border: "none",

    background:
      listening

        ? "#dc2626"

        : "linear-gradient(90deg,#38bdf8,#2563eb)",

    color: "white",

    display: "flex",

    alignItems: "center",

    justifyContent: "center",

    fontSize: "20px",

    boxShadow:
      listening

        ? "0 0 25px rgba(220,38,38,0.7)"

        : "0 10px 25px rgba(37,99,235,0.35)",

    transition: "0.3s ease",

    flexShrink: 0,
  }}
>

  <FaMicrophone />

</button>

       <button

  onClick={sendQuestion}

  disabled={loading}

  style={{

    width: "52px",

    height: "52px",

    borderRadius: "50%",

    border: "none",

    background:
      "linear-gradient(90deg,#38bdf8,#2563eb)",

    color: "white",

    display: "flex",

    alignItems: "center",

    justifyContent: "center",

    fontSize: "18px",

    boxShadow:
      "0 10px 25px rgba(37,99,235,0.35)",

    transition: "0.3s ease",

    flexShrink: 0,
  }}
>

  <FaPaperPlane />

</button>

      </div>

    </div>
  );
}

export default ChatPage;