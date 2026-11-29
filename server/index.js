import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.join(here, ".env") });

const app = express();
const PORT = process.env.PORT || 5000;

app.disable("x-powered-by");
app.use(cors());
app.use(express.json({ limit: "32kb" }));

app.get("/api/health", (_req, res) => {
  res.json({
    success: true,
    app: "VoiceMate",
    status: "ok",
    message: "VoiceMate API is running"
  });
});

function fallbackReply(message, language) {
  const text = message.toLowerCase();

  const replies = {
    en: {
      greeting: "Hello! I'm VoiceMate. How can I help you today?",
      time: `The current time is ${new Date().toLocaleTimeString("en-IN")}.`,
      reminder: "You can add a reminder in the Reminders section. Reminders are saved in this browser.",
      emergency: "If someone is in immediate danger, contact local emergency services now. You can use your saved emergency contact in the Emergency Contact section.",
      help: "I can answer simple questions, tell you the time, and help you manage reminders and emergency contacts. Add an AI API key on the server for richer answers.",
      default: "I'm here to help. Could you tell me a little more? Try asking for help, the time, or a reminder."
    },
    te: {
      greeting: "నమస్కారం! నేను VoiceMate. మీకు ఎలా సహాయం చేయగలను?",
      time: `ప్రస్తుత సమయం ${new Date().toLocaleTimeString("te-IN")}.`,
      reminder: "రిమైండర్స్ విభాగంలో రిమైండర్ జోడించవచ్చు. అవి ఈ బ్రౌజర్‌లో సేవ్ అవుతాయి.",
      emergency: "తక్షణ ప్రమాదం ఉంటే వెంటనే స్థానిక అత్యవసర సేవలను సంప్రదించండి. Emergency Contact విభాగంలో సేవ్ చేసిన పరిచయాన్ని ఉపయోగించవచ్చు.",
      help: "నేను సాధారణ ప్రశ్నలకు సమాధానం ఇవ్వగలను, సమయం చెప్పగలను, రిమైండర్లు మరియు అత్యవసర పరిచయాలను నిర్వహించడంలో సహాయపడగలను.",
      default: "నేను సహాయం చేయడానికి ఇక్కడ ఉన్నాను. దయచేసి మరికొంత వివరించండి."
    },
    hi: {
      greeting: "नमस्ते! मैं VoiceMate हूँ। आज मैं आपकी कैसे मदद कर सकता हूँ?",
      time: `अभी का समय ${new Date().toLocaleTimeString("hi-IN")} है।`,
      reminder: "आप Reminders सेक्शन में रिमाइंडर जोड़ सकते हैं। ये इसी ब्राउज़र में सेव होते हैं।",
      emergency: "अगर कोई तुरंत खतरे में है, तो अभी स्थानीय आपातकालीन सेवा से संपर्क करें। आप Emergency Contact सेक्शन में सेव किया गया संपर्क इस्तेमाल कर सकते हैं।",
      help: "मैं सामान्य सवालों के जवाब दे सकता हूँ, समय बता सकता हूँ और रिमाइंडर तथा आपातकालीन संपर्क संभालने में मदद कर सकता हूँ।",
      default: "मैं आपकी मदद के लिए यहाँ हूँ। कृपया थोड़ा और बताएं।"
    }
  };

  const r = replies[language] || replies.en;
  if (/(hello|hi|hey|హలో|నమస్కారం|नमस्ते)/i.test(text)) return r.greeting;
  if (/(time|సమయం|समय)/i.test(text)) return r.time;
  if (/(remind|reminder|రిమైండర్|याद दिला)/i.test(text)) return r.reminder;
  if (/(emergency|danger|అత్యవసర|आपात|help me|మదद|मदद)/i.test(text)) return r.emergency;
  if (/(help|what can you do|సహాయం|मदद)/i.test(text)) return r.help;
  return r.default;
}

async function getOptionalAIReply(message, language) {
  const apiKey = process.env.OPENAI_API_KEY;

  // The project remains usable when no key is configured.
  if (!apiKey) {
    return { reply: fallbackReply(message, language), mode: "fallback" };
  }

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
        instructions:
          `You are VoiceMate, a friendly and careful multilingual assistant. Reply in the selected language (${language}). Keep replies clear and concise. For emergencies, advise the user to contact local emergency services. Never claim you have contacted anyone or dispatched help.`,
        input: message
      })
    });

    if (!response.ok) {
      throw new Error(`AI provider returned HTTP ${response.status}`);
    }

    const data = await response.json();
    const outputText = data.output
      ?.flatMap((item) => item.content || [])
      ?.find((item) => item.type === "output_text")
      ?.text;

    if (!outputText) throw new Error("AI provider returned no text");
    return { reply: outputText, mode: "ai" };
  } catch (error) {
    console.error("Optional AI failed; using fallback:", error.message);
    return { reply: fallbackReply(message, language), mode: "fallback" };
  }
}

app.post("/api/chat", async (req, res) => {
  const { message, language = "en" } = req.body || {};

  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({
      success: false,
      message: "Please enter a message."
    });
  }

  if (message.length > 4000) {
    return res.status(400).json({
      success: false,
      message: "Message is too long. Please keep it under 4,000 characters."
    });
  }

  const selectedLanguage = ["en", "te", "hi"].includes(language) ? language : "en";
  const result = await getOptionalAIReply(message.trim(), selectedLanguage);
  res.json({ success: true, ...result });
});

// Serve the built frontend when deployed or run through Docker.
const frontendDist = path.resolve(here, "../client/dist");
app.use(express.static(frontendDist));
app.get("*", (req, res, next) => {
  if (req.path.startsWith("/api/")) return next();
  res.sendFile(path.join(frontendDist, "index.html"), (error) => {
    if (error) next();
  });
});

app.listen(PORT, "0.0.0.0", () => {
  console.log(`VoiceMate server listening on port ${PORT}`);
});
