import React, { useState } from "react";
import axios from "axios";
import "./App.css";
import ReactMarkdown from 'react-markdown';


function App() {
  const [uploadText, setUploadText] = useState("");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [loading, setLoading] = useState(false);

  const handleUpload = async () => {
    if (!uploadText.trim()) return alert("Please enter content to upload.");
    try {
      setLoading(true);
      const res = await axios.post("http://localhost:5000/upload", {
        content: uploadText,
      });
      alert(res.data.message);
      setUploadText("");
    } catch {
      alert("Upload failed");
    } finally {
      setLoading(false);
    }
  };

  const handleAsk = async () => {
    if (!question.trim()) return alert("Please enter a question.");
    try {
      setLoading(true);
      const res = await axios.post("http://localhost:5000/ask", { question });
      setAnswer(res.data.answer);
    } catch {
      alert("Failed to get answer");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="app-container">
      <h2>Personal Q&A Assistant</h2>

      <textarea
        rows="6"
        placeholder="Enter content to upload"
        value={uploadText}
        onChange={(e) => setUploadText(e.target.value)}
      />
      <br />
      <button onClick={handleUpload} disabled={loading}>
        {"Upload"}
      </button>

      <hr />

      <input
        type="text"
        placeholder="Ask your question"
        value={question}
        onChange={(e) => setQuestion(e.target.value)}
      />
      <br />
      <button onClick={handleAsk} disabled={loading}>
        {loading ? "Asking..." : "Ask"}
      </button>

      {answer && (
        <div className="answer-box">
          <strong>Answer:</strong>
          <p> <ReactMarkdown>{answer}</ReactMarkdown></p>
        </div>
      )}
    </div>
  );
}

export default App;
