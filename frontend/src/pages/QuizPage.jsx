import {cache} from "../services/queries";
import { useState }
from "react";

import API from "../services/api";
import { BrandLoader } from "../components/BrandLogo";
import { toast } from "react-toastify";

import { useParams }
from "react-router-dom";
import { useNavigate }
from "react-router-dom";


function QuizPage() {
  
  
  const navigate =
  useNavigate();

  const { id } = useParams();

  const [quiz, setQuiz] =
    useState([]);
  
  const [currentQuestion,
setCurrentQuestion] =
  useState(0);

const [score, setScore] =
  useState(0);

const [selectedAnswer,
setSelectedAnswer] =
  useState(null);

const [showResult,
setShowResult] =
    useState(false);
  
  const [quizStarted,
setQuizStarted] =
    useState(false);
  
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resultSaved, setResultSaved] = useState(false);

  const [attemptId,setAttemptId] = useState("");
  const [answers,setAnswers] = useState([]);
  const [sources,setSources]=useState([]);
  const [review,setReview] = useState([]);
  const [reasons,setReasons]=useState([]);

  // FETCH QUIZ

  const fetchQuiz = async (level) => {
    try {
      setLoading(true);
      setError("");
      setResultSaved(false);
      setCurrentQuestion(0);
      setScore(0);
      setSelectedAnswer(null);
      setShowResult(false);

      const response = await API.get(
        `/quiz/${id}?difficulty=${encodeURIComponent(level)}`
      );

      const items = Array.isArray(response.data?.quiz) ? response.data.quiz : [];
      if (items.length === 0) {
        setError("No quiz questions could be generated for this document.");
        setQuizStarted(false);
        return;
      }

      setAttemptId(response.data.attemptId);
      setAnswers([]);
      setReview([]);
      setQuiz(items);
      setQuizStarted(true);
    } catch (err) {
      const msg = err.response?.data?.message || "Failed to generate quiz";
      setError(msg);
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  const handleAnswer = option => {
    setSelectedAnswer(option);
    setAnswers([...answers,{id:quiz[currentQuestion].id,option}]);
  };
  const handleNext = async () => {
    if (resultSaved) return;
    if (currentQuestion + 1 < quiz.length) {
      setSelectedAnswer(null);
      setCurrentQuestion(currentQuestion+1);
      return;
    }
    try {
      setResultSaved(true);
      const {data} = await API.post("/quiz-results/save",{fileId:id,attemptId,answers});
      setScore(data.score);
      setReasons(data.explanations||[]);cache.invalidateQueries({queryKey:["/learning/dashboard"]});
      setSources(data.sources||[]);
      setReview(data.correctAnswers || []);
      setShowResult(true);
    } catch {
      setResultSaved(false);
      toast.error("Could not submit answers. Please retry.");
    }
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
      <h2 className="fw-bold mb-4" style={{ color: "var(--nx-text)" }}>

        AI Quiz

      </h2>

      {error && (
        <div className="alert alert-danger mb-4">{error}</div>
      )}

      {!quizStarted ? (

  <div
    className="p-5 rounded text-center nx-card"
  >

    <h3 className="mb-4">

      Select Difficulty

    </h3>

    <div className="d-flex gap-3 justify-content-center flex-wrap">

      <button
        className="btn btn-success"

        onClick={() => {
          fetchQuiz("easy");
        }}
      >

        Easy

      </button>

      <button
        className="btn btn-warning"

        onClick={() => {
          fetchQuiz("moderate");
        }}
      >

        Moderate

      </button>

      <button
        className="btn btn-danger"

        onClick={() => {
          fetchQuiz("hard");
        }}
      >

        Hard

      </button>

    </div>

  </div>

) : loading ? (

  <BrandLoader label="Generating Quiz..." minHeight="40vh" />

) : (

  <>
    {quiz.length > 0 &&
    !showResult && (

      <div
        className="p-4 rounded nx-card"
      >

        <h3 className="mb-4">

          Question
          {" "}
          {currentQuestion + 1}
          {" / "}
          {quiz.length}

        </h3>

        <h4 className="mb-4">

          {
            quiz[currentQuestion]
              .question
          }

        </h4>

        <div className="d-flex flex-column gap-3">

          {quiz[currentQuestion]
            .options.map(
              (option, index) => (

                <button
                  key={index}

                  className="btn"

                  disabled={
                    selectedAnswer
                  }

                  onClick={() =>
                    handleAnswer(option)
                  }

                  style={{

                    background:
                      selectedAnswer === option

                        ? "#2563eb"
                        : "#0f172a",

                    color: "white",

                    border:
                      "1px solid rgba(255,255,255,0.12)",

                    padding: "14px",

                    textAlign: "left",
                  }}
                >

                  {option}

                </button>
          ))}

        </div>

        {selectedAnswer && (

          <button
            className="btn btn-primary mt-4"

            disabled={resultSaved} onClick={handleNext}
          >

            Next Question

          </button>
        )}

      </div>
    )}

    {showResult && review.length > 0 && <details className="mb-3"><summary>Review answers</summary>
      {review.map((answer,i)=><p key={i}>{quiz[i].question} — Your answer: {answers[i].option}. Correct answer: {answer} {sources[i]?.page&&` · Page ${sources[i].page}`} {reasons[i]&&<span> AI explanation — {reasons[i]}</span>} {sources[i]?.excerpt&&<q>{sources[i].excerpt}</q>}</p>)}
    </details>}
    {showResult && (

  <div
    className="p-5 rounded text-center"
    style={{

      background:
        "linear-gradient(135deg,#0f172a,#1e293b)",

      color: "white",

      border:
        "1px solid rgba(255,255,255,0.08)",

      boxShadow:
        "0 20px 50px rgba(0,0,0,0.35)",
    }}
  >

    <h1
      style={{
        fontWeight: "700",
      }}
    >

      🎉 Quiz Completed

    </h1>

    <h2
      className="mt-4"
      style={{
        color: "#38bdf8",
      }}
    >

      {score}
      {" / "}
      {quiz.length}

    </h2>

    <h4
      className="mt-3"
      style={{
        color: "#cbd5e1",
      }}
    >

      Accuracy:
      {" "}
      {Math.round(
        (score / quiz.length) * 100
      )}
      %

    </h4>

    {/* PROGRESS BAR */}

    <div
      className="mx-auto mt-4"
      style={{

        height: "18px",

        width: "80%",

        background:
          "rgba(255,255,255,0.08)",

        borderRadius: "30px",

        overflow: "hidden",
      }}
    >

      <div
        style={{

          height: "100%",

          width:
            `${(score / quiz.length) * 100}%`,

          background:
            "linear-gradient(90deg,#38bdf8,#2563eb)",

          borderRadius: "30px",

          transition:
            "1s ease",
        }}
      ></div>

    </div>

    {/* PERFORMANCE MESSAGE */}

    <div className="mt-5">

      {(score / quiz.length)
        >= 0.8 && (

        <h3
          style={{
            color: "#4ade80",
          }}
        >

          Excellent Performance 🚀

        </h3>
      )}

      {(score / quiz.length)
        >= 0.5 &&

        (score / quiz.length)
          < 0.8 && (

        <h3
          style={{
            color: "#facc15",
          }}
        >

          Good Job 👍

        </h3>
      )}

      {(score / quiz.length)
        < 0.5 && (

        <h3
          style={{
            color: "#f87171",
          }}
        >

          Keep Practicing 📚

        </h3>
      )}

    </div>

    {/* STATS */}

    <div
      className="d-flex justify-content-center gap-5 mt-5 flex-wrap"
    >

      <div>

        <h2
          style={{
            color: "#4ade80",
          }}
        >

          {score}

        </h2>

        <p>
          Correct
        </p>

      </div>

      <div>

        <h2
          style={{
            color: "#f87171",
          }}
        >

          {quiz.length - score}

        </h2>

        <p>
          Wrong
        </p>

      </div>

    </div>

    <button
      type="button"
      className="btn btn-primary mt-4"
      onClick={() => {
        setQuizStarted(false);
        setShowResult(false);
        setQuiz([]);
      }}
    >
      Take Another Quiz
    </button>

  </div>
)}
  </>
)}

    </div>
  );
}

export default QuizPage;