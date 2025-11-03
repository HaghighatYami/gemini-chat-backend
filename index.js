// index.js
import express from "express";
import cors from "cors";
import bodyParser from "body-parser";
import { GoogleGenerativeAI } from "@google/generative-ai";
import path from "path";

const app = express();
app.use(cors());
app.use(bodyParser.json());

// کلید از متغیر محیطی بخون
const API_KEY = "AIzaSyDT5xZIfM6w3C_hvd0YblwN0WA_TTE8my4";
if (!API_KEY) {
  console.error("ERROR: GOOGLE_API_KEY is not set in environment variables.");
  // ادامه میدیم ولی درخواست‌ها خطا میدن
}

const genAI = new GoogleGenerativeAI("AIzaSyDT5xZIfM6w3C_hvd0YblwN0WA_TTE8my4");

// تعریف لیست مدل‌های مجاز (برای نمایش در فرانت و اعتبارسنجی در بک)
const AVAILABLE_MODELS = [
  { id: "models/gemini-2.5-pro", name: "gemini-2.5-pro" },
  { id: "models/gemini-2.5-pro-preview", name: "gemini-2.5-pro-preview" },
  { id: "models/gemini-2.5-flash", name: "gemini-2.5-flash" },
  { id: "models/gemini-2.5-flash-lite", name: "gemini-2.5-flash-lite" },
  { id: "models/gemini-2.5-flash-preview", name: "gemini-2.5-flash-preview" },
  {
    id: "models/gemini-2.5-flash-lite-preview",
    name: "gemini-2.5-flash-lite-preview",
  },
  {
    id: "models/gemini-2.5-flash-thinking-exp-01-21",
    name: "gemini-2.5-flash-thinking-exp-01-21",
  },
  { id: "models/gemma-3-27b-it", name: "gemma-3-27b-it" },
  { id: "models/learnlm-2.0-flash", name: "learnlm-2.0-flash" },
  {
    id: "models/gemini-robotics-er-1.5-preview",
    name: "gemini-robotics-er-1.5-preview",
  },
  {
    id: "models/gemini-2.5-computer-use-preview",
    name: "gemini-2.5-computer-use-preview",
  },
];

// فایل‌های static از پوشه public
app.use(express.static(path.join(process.cwd(), "public")));

app.get("/", (req, res) => {
  res.sendFile(path.join(process.cwd(), "public", "index.html"));
});

// API: لیست مدل‌ها
app.get("/api/models", (req, res) => {
  res.json(AVAILABLE_MODELS);
});

// API: پرسش به مدل
// لیست مدل‌هایی که تصویر پشتیبانی می‌کنند (بر اساس مستندات Gemini)
const VISION_MODELS = [
  "gemini-2.5-pro",
  "gemini-2.5-flash",
  // اگر مدل‌های دیگه‌ای داری که vision دارن، اینجا اضافه کن
];

app.post("/api/ask", async (req, res) => {
  try {
    const prompt = req.body.prompt;
    const modelId = req.body.model;
    const imageBase64 = req.body.imageBase64; // اختیاری

    if (!prompt) return res.status(400).json({ error: "prompt is required" });
    if (!modelId) return res.status(400).json({ error: "model is required" });

    const modelInfo = AVAILABLE_MODELS.find((m) => m.id === modelId);
    if (!modelInfo)
      return res
        .status(400)
        .json({ error: "Requested model is not available" });

    if (!API_KEY) {
      return res.status(500).json({ error: "Server API key not configured" });
    }

    const modelClient = genAI.getGenerativeModel({ model: modelId });

    let parts = [prompt];

    // اگر تصویر فرستاده شده
    if (imageBase64) {
      const modelName = modelId.split("/").pop(); // مثلاً "gemini-1.5-flash"
      const isVisionCapable = VISION_MODELS.some((vm) =>
        modelName.includes(vm),
      );

      if (!isVisionCapable) {
        return res
          .status(400)
          .json({ error: "Selected model does not support image input." });
      }

      // جدا کردن MIME type اگر وجود داشت (مثلاً "data:image/jpeg;base64,...")
      let cleanBase64 = imageBase64;
      let mimeType = "image/jpeg"; // پیش‌فرض

      if (imageBase64.startsWith("data:image/")) {
        const match = imageBase64.match(/^data:(image\/[^;]+);base64,/);
        if (match) {
          mimeType = match[1];
          cleanBase64 = imageBase64.split(",")[1];
        }
      }

      parts = [
        { text: prompt },
        {
          inlineData: {
            data: cleanBase64,
            mimeType: mimeType,
          },
        },
      ];
    }

    const result = await modelClient.generateContent({ parts });

    const reply =
      result?.response?.text && typeof result.response.text === "function"
        ? result.response.text()
        : result?.response || result?.output || JSON.stringify(result);

    res.json({ reply });
  } catch (err) {
    console.error("Error calling generative model:", err);
    res.status(500).json({ error: err.message || "server error" });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});
