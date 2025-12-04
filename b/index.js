const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");
const cors = require("cors");


const { ChatOllama, OllamaEmbeddings } = require("@langchain/ollama");

const { ChatPromptTemplate } = require("@langchain/core/prompts");
const { RunnableSequence } = require("@langchain/core/runnables");

const { CharacterTextSplitter } = require("langchain/text_splitter");

const app = express();
app.use(bodyParser.json());
app.use(cors());

mongoose.connect("mongodb://127.0.0.1:27017/personal_qa", {
  useNewUrlParser: true,
  useUnifiedTopology: true,
});
const db = mongoose.connection;
db.on("error", console.error.bind(console, "MongoDB error:"));
db.once("open", () => console.log("MongoDB connected"));

const PersonalDataSchema = new mongoose.Schema({
  content: String,
  embedding: [Number],
});
const PersonalData = mongoose.model("PersonalData", PersonalDataSchema);

const model = new ChatOllama({ model: "mistral", temperature: 0.7 });
const embeddings = new OllamaEmbeddings({ model: "nomic-embed-text" });

app.post("/upload", async (req, res) => {
  try {
    const { content } = req.body;
    if (!content) return res.status(400).json({ error: "Content is required" });

    const splitter = new CharacterTextSplitter({ chunkSize: 500, chunkOverlap: 50 });
    const docs = await splitter.createDocuments([content]);
    console.log("test",docs)
    const vectors = await embeddings.embedDocuments(docs.map((d) => d.pageContent));

    for (let i = 0; i < docs.length; i++) {
      await new PersonalData({
        content: docs[i].pageContent,
        embedding: vectors[i],
      }).save();
    }

    res.json({ message: " Data embedded and saved to MongoDB" });
  } catch (err) {
    console.error("Upload error:", err);
    res.status(500).json({ error: "Failed to upload content" });
  }
});

app.post("/ask", async (req, res) => {
  try {
    const { question } = req.body;
    if (!question) return res.status(400).json({ error: "Question is required" });

    const questionEmbedding = await embeddings.embedQuery(question);
    const allData = await PersonalData.find({});

    let context = "";

    if (allData.length > 0) {
      function cosineSimilarity(vecA, vecB) {
        const dot = vecA.reduce((sum, val, i) => sum + val * vecB[i], 0);
        const magA = Math.sqrt(vecA.reduce((sum, val) => sum + val * val, 0));
        const magB = Math.sqrt(vecB.reduce((sum, val) => sum + val * val, 0));
        return dot / (magA * magB);
      }

      const scored = allData.map((doc) => ({
        content: doc.content,
        score: cosineSimilarity(questionEmbedding, doc.embedding),
      }));

      scored.sort((a, b) => b.score - a.score);
      const topMatches = scored.slice(0, 3);
      context = topMatches.map((d) => d.content).join("\n");
    }

    const promptText = context
  ? `You are a helpful personal assistant. Use the following context if needed to answer the question:\n\n${context}\n\nQuestion: ${question}`
  : `You are a helpful personal assistant. Answer the following question:\n\nQuestion: ${question}`;


    const prompt = ChatPromptTemplate.fromTemplate(promptText);

    const chain = RunnableSequence.from([
      prompt,
      model,
    ]);

    const result = await chain.invoke(context ? { context, question } : { question });

    res.json({ answer: result.text.trim() });
  } catch (err) {
    console.error("Ask error:", err);
    res.status(500).json({ error: "Something went wrong with answering the question" });
  }
});


app.listen(5000, () => {
  console.log(" Server running at http://localhost:5000");
});
