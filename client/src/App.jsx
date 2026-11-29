import { useEffect, useRef, useState } from "react";
import {
  Activity, AlertTriangle, ArrowUp, Bell, Check, Clock3, Languages,
  MessageCircle, Mic, MicOff, Phone, Plus, ShieldCheck, Sparkles,
  Trash2, Volume2, VolumeX
} from "lucide-react";
import { understand } from "./lib/commands.js";

const VOICE_TEXT = {
  en: { saved: "Reminder saved for", due: "Reminder", none: "You have no pending reminders.", needTime: "Please say the time too, for example: remind me to take medicine at 8 pm.", noContact: "Save an emergency contact first.", sos: "SOS Emergency" },
  te: { saved: "రిమైండర్ సేవ్ అయింది", due: "రిమైండర్", none: "మీకు రిమైండర్లు లేవు.", needTime: "దయచేసి సమయం కూడా చెప్పండి. ఉదాహరణ: రాత్రి 8 గంటలకు మందు గుర్తు చేయి.", noContact: "ముందుగా అత్యవసర పరిచయాన్ని సేవ్ చేయండి.", sos: "SOS అత్యవసరం" },
  hi: { saved: "रिमाइंडर सेव हो गया", due: "रिमाइंडर", none: "कोई रिमाइंडर बाकी नहीं है।", needTime: "कृपया समय भी बताएँ। जैसे: रात 8 बजे दवा याद दिलाना।", noContact: "पहले आपातकालीन संपर्क सेव करें।", sos: "SOS आपातकाल" }
};

const LANGUAGES = {
  en: {
    label: "English",
    speech: "en-IN",
    welcome: "Hi! I'm VoiceMate. Tap the microphone or type a message to get started.",
    placeholder: "Ask VoiceMate anything..."
  },
  te: {
    label: "తెలుగు",
    speech: "te-IN",
    welcome: "నమస్కారం! నేను VoiceMate. మైక్రోఫోన్ నొక్కండి లేదా సందేశం టైప్ చేయండి.",
    placeholder: "మీ సందేశాన్ని టైప్ చేయండి..."
  },
  hi: {
    label: "हिन्दी",
    speech: "hi-IN",
    welcome: "नमस्ते! मैं VoiceMate हूँ। शुरू करने के लिए माइक्रोफ़ोन दबाएँ या संदेश लिखें।",
    placeholder: "अपना संदेश लिखें..."
  }
};

function readStorage(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value ? JSON.parse(value) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  const [language, setLanguage] = useState(() => {
    const saved = readStorage("voicemate-language", "en");
    return LANGUAGES[saved] ? saved : "en";
  });
  const [messages, setMessages] = useState(() => [
    { id: "welcome", role: "assistant", text: LANGUAGES[language].welcome, mode: "welcome" }
  ]);
  const [input, setInput] = useState("");
  const [listening, setListening] = useState(false);
  const [speaking, setSpeaking] = useState(true);
  const [busy, setBusy] = useState(false);
  const [mode, setMode] = useState("fallback");
  const [reminders, setReminders] = useState(() => readStorage("voicemate-reminders", []));
  const [reminderText, setReminderText] = useState("");
  const [reminderTime, setReminderTime] = useState("");
  const [contact, setContact] = useState(() => readStorage("voicemate-contact", { name: "", phone: "" }));
  const [contactName, setContactName] = useState(contact.name);
  const [contactPhone, setContactPhone] = useState(contact.phone);
  const [notice, setNotice] = useState("");
  const bottomRef = useRef(null);
  const recognitionRef = useRef(null);

  useEffect(() => {
    localStorage.setItem("voicemate-reminders", JSON.stringify(reminders));
  }, [reminders]);

  useEffect(() => {
    localStorage.setItem("voicemate-contact", JSON.stringify(contact));
  }, [contact]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, busy]);

  useEffect(() => {
    localStorage.setItem("voicemate-language", JSON.stringify(language));
  }, [language]);

  // Reminder alerts are intentionally active only while this page is open.
  useEffect(() => {
    const checkDueReminders = () => {
      const now = Date.now();
      const due = reminders.filter((item) => !item.done && !item.alerted && item.time && new Date(item.time).getTime() <= now);
      if (!due.length) return;

      const message = `${VOICE_TEXT[language].due}: ${due.map((item) => item.text).join(", ")}`;
      setNotice(message);
      speak(message);
      if (window.Notification?.permission === "granted") {
        navigator.serviceWorker?.ready.then((worker) => worker.showNotification("VoiceMate", { body: message }));
      }
      setReminders((current) => current.map((item) =>
        due.some((d) => d.id === item.id) ? { ...item, alerted: true } : item
      ));
    };

    checkDueReminders();
    const timer = window.setInterval(checkDueReminders, 5000);
    return () => window.clearInterval(timer);
  }, [reminders, language, speaking]);

  useEffect(() => () => {
    recognitionRef.current?.stop();
    window.speechSynthesis?.cancel();
  }, []);

  function speak(text) {
    if (!speaking || !("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = LANGUAGES[language].speech;
    window.speechSynthesis.speak(utterance);
  }

  async function sendMessage(value = input) {
    const message = value.trim();
    if (!message || busy) return;

    setInput("");
    setMessages((current) => [
      ...current,
      { id: `${Date.now()}-user`, role: "user", text: message }
    ]);
    if (handleCommand(message)) return;
    setBusy(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message, language })
      });

      if (!response.ok) throw new Error("The server returned an error.");
      const data = await response.json();
      setMode(data.mode || "fallback");
      setMessages((current) => [
        ...current,
        {
          id: `${Date.now()}-assistant`,
          role: "assistant",
          text: data.reply,
          mode: data.mode
        }
      ]);
      speak(data.reply);
    } catch {
      const errorText = {
        en: "I couldn't connect to the server. Check that the backend is running, then try again.",
        te: "సర్వర్‌కు కనెక్ట్ కాలేకపోయాను. బ్యాకెండ్ నడుస్తోందో చూసి మళ్లీ ప్రయత్నించండి.",
        hi: "सर्वर से कनेक्ट नहीं हो पाया। बैकएंड चल रहा है या नहीं जाँचें और फिर कोशिश करें।"
      }[language];
      setMessages((current) => [
        ...current,
        { id: `${Date.now()}-error`, role: "assistant", text: errorText }
      ]);
    } finally {
      setBusy(false);
    }
  }

  // Commands handled on the device, so they work without the server or an AI key.
  function handleCommand(message) {
    const command = understand(message);
    const words = VOICE_TEXT[language];
    const formatTime = (value) => new Date(value).toLocaleString(LANGUAGES[language].speech, { dateStyle: "medium", timeStyle: "short" });
    let reply;

    if (command.type === "emergency" || command.type === "call") {
      // Let the user's message appear before the confirmation box opens.
      window.setTimeout(callContact, 100);
      return true;
    }
    if (command.type === "addReminder") {
      setReminders((current) => [
        ...current,
        { id: `${Date.now()}`, text: command.title, time: new Date(command.at).toISOString(), done: false, alerted: false }
      ]);
      reply = `${words.saved} ${formatTime(command.at)}: ${command.title}`;
    } else if (command.type === "listReminders") {
      reply = reminders.filter((item) => !item.done)
        .map((item) => item.time ? `${item.text}, ${formatTime(item.time)}` : item.text)
        .join(". ") || words.none;
    } else if (command.type === "needTime") {
      reply = words.needTime;
    } else {
      return false;
    }

    setMessages((current) => [...current, { id: `${Date.now()}-assistant`, role: "assistant", text: reply }]);
    speak(reply);
    return true;
  }

  function startListening() {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setNotice("Speech recognition is not available in this browser. Try a supported version of Chrome or type your message.");
      return;
    }

    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = LANGUAGES[language].speech;
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript;
      setInput(transcript);
      setListening(false);
      sendMessage(transcript);
    };
    recognition.onerror = () => {
      setListening(false);
      setNotice("Microphone recognition stopped. Check microphone permission and try again.");
    };
    recognition.onend = () => setListening(false);

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setListening(true);
    } catch {
      setListening(false);
      setNotice("Could not start the microphone. Please try again.");
    }
  }

  function changeLanguage(nextLanguage) {
    setLanguage(nextLanguage);
    setMessages([{
      id: `welcome-${Date.now()}`,
      role: "assistant",
      text: LANGUAGES[nextLanguage].welcome,
      mode: "welcome"
    }]);
    window.speechSynthesis?.cancel();
  }

  function addReminder(event) {
    event.preventDefault();
    if (window.Notification?.permission === "default") Notification.requestPermission();
    if (!reminderText.trim()) return;

    if (reminderTime && new Date(reminderTime).getTime() < Date.now()) {
      setNotice("Choose a future date and time for this reminder.");
      return;
    }

    setReminders((current) => [
      ...current,
      {
        id: `${Date.now()}`,
        text: reminderText.trim(),
        time: reminderTime,
        done: false,
        alerted: false
      }
    ]);
    setReminderText("");
    setReminderTime("");
  }

  function saveContact(event) {
    event.preventDefault();
    if (!contactName.trim() || !contactPhone.trim()) {
      setNotice("Enter both a contact name and phone number.");
      return;
    }

    setContact({ name: contactName.trim(), phone: contactPhone.trim() });
    setNotice("Emergency contact saved on this device.");
  }

  function callContact() {
    if (!contact.phone) {
      setNotice(VOICE_TEXT[language].noContact);
      speak(VOICE_TEXT[language].noContact);
      return;
    }

    const confirmed = window.confirm(
      `Open your phone dialer to call ${contact.name} (${contact.phone})?`
    );
    if (confirmed) {
      window.location.href = `tel:${contact.phone.replace(/[^\d+]/g, "")}`;
    }
  }

  const pendingCount = reminders.filter((item) => !item.done).length;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#" aria-label="VoiceMate home">
          <span className="brand-icon"><Activity size={21} /></span>
          <span>Voice<span className="brand-accent">Mate</span><small>YOUR VOICE COMPANION</small></span>
        </a>
        <div className="top-actions">
          <span className="status"><i /> System ready</span>
          <label className="language-select">
            <Languages size={16} />
            <select value={language} onChange={(event) => changeLanguage(event.target.value)} aria-label="Choose language">
              {Object.entries(LANGUAGES).map(([key, item]) => (
                <option key={key} value={key}>{item.label}</option>
              ))}
            </select>
          </label>
        </div>
      </header>

      <main className="layout">
        <section className="main-column">
          <div className="hero">
            <div className="eyebrow"><Sparkles size={14} /> PERSONAL VOICE ASSISTANT</div>
            <h1>A little help,<br /><span>just by speaking.</span></h1>
            <p>Talk naturally in your language. VoiceMate helps you stay informed, organized and connected.</p>
            <div className="hero-tags">
              <span><ShieldCheck size={14} /> Your data stays in this browser</span>
              <span><Languages size={14} /> 3 languages</span>
            </div>
          </div>

          <button className="sos-button" onClick={callContact}>
            <AlertTriangle size={22} /> {VOICE_TEXT[language].sos}
          </button>

          <section className="chat-card">
            <div className="section-heading">
              <div>
                <span className="heading-icon"><MessageCircle size={17} /></span>
                <div><h2>Talk to VoiceMate</h2><p>Your conversation</p></div>
              </div>
              <button
                className="icon-button"
                onClick={() => setSpeaking((value) => !value)}
                title={speaking ? "Mute spoken replies" : "Enable spoken replies"}
                aria-label={speaking ? "Mute spoken replies" : "Enable spoken replies"}
              >
                {speaking ? <Volume2 size={18} /> : <VolumeX size={18} />}
              </button>
            </div>

            <div className="chat-messages" aria-live="polite">
              {messages.map((item) => (
                <div className={`message-row ${item.role}`} key={item.id}>
                  <div className="avatar">{item.role === "assistant" ? <Activity size={16} /> : "Y"}</div>
                  <div className="bubble">
                    <p>{item.text}</p>
                    {item.mode && item.mode !== "welcome" && (
                      <small>{item.mode === "ai" ? "AI response" : "VoiceMate response"}</small>
                    )}
                  </div>
                </div>
              ))}
              {busy && <div className="typing"><span /><span /><span /> VoiceMate is thinking…</div>}
              <div ref={bottomRef} />
            </div>

            <div className="composer">
              <button
                className={`mic-button ${listening ? "listening" : ""}`}
                onClick={startListening}
                aria-label={listening ? "Stop listening" : "Start voice input"}
              >
                {listening ? <MicOff size={21} /> : <Mic size={21} />}
              </button>
              <input
                value={input}
                onChange={(event) => setInput(event.target.value)}
                onKeyDown={(event) => event.key === "Enter" && sendMessage()}
                placeholder={LANGUAGES[language].placeholder}
                aria-label="Message"
              />
              <button className="send-button" onClick={() => sendMessage()} disabled={!input.trim() || busy} aria-label="Send message">
                <ArrowUp size={20} />
              </button>
            </div>
            <p className="microphone-hint">{listening ? "Listening… speak now" : "Tap and Speak, or type your message."}</p>
          </section>
        </section>

        <aside className="side-column">
          <section className="side-card reminder-card">
            <div className="section-heading">
              <div>
                <span className="heading-icon amber"><Bell size={17} /></span>
                <div><h2>Reminders <span className="count">{pendingCount}</span></h2><p>Keep track of your day</p></div>
              </div>
            </div>
            <form className="reminder-form" onSubmit={addReminder}>
              <input
                value={reminderText}
                onChange={(event) => setReminderText(event.target.value)}
                placeholder="What should I remind you?"
                aria-label="Reminder text"
                required
              />
              <div className="reminder-controls">
                <input type="datetime-local" value={reminderTime} onChange={(event) => setReminderTime(event.target.value)} aria-label="Reminder date and time" />
                <button type="submit" className="add-button"><Plus size={16} /> Add</button>
              </div>
            </form>
            <div className="reminder-list">
              {reminders.length === 0 ? (
                <p className="empty-state"><Clock3 size={18} /> Your reminders will appear here.</p>
              ) : reminders.map((item) => (
                <div className={`reminder-item ${item.done ? "done" : ""}`} key={item.id}>
                  <button
                    className="check-button"
                    onClick={() => setReminders((current) => current.map((reminder) =>
                      reminder.id === item.id ? { ...reminder, done: !reminder.done } : reminder
                    ))}
                    aria-label="Mark reminder complete"
                  ><Check size={14} /></button>
                  <div>
                    <strong>{item.text}</strong>
                    {item.time && <small>{new Date(item.time).toLocaleString()}</small>}
                  </div>
                  <button
                    className="delete-button"
                    onClick={() => setReminders((current) => current.filter((reminder) => reminder.id !== item.id))}
                    aria-label="Delete reminder"
                  ><Trash2 size={15} /></button>
                </div>
              ))}
            </div>
            <p className="fine-print">Saved in this browser. Keep this page open to see due-time alerts.</p>
          </section>

          <section className="side-card emergency-card">
            <div className="section-heading">
              <div>
                <span className="heading-icon red"><AlertTriangle size={17} /></span>
                <div><h2>Emergency contact</h2><p>Someone you can reach quickly</p></div>
              </div>
            </div>
            <form className="contact-form" onSubmit={saveContact}>
              <input value={contactName} onChange={(event) => setContactName(event.target.value)} placeholder="Contact name" aria-label="Contact name" />
              <input value={contactPhone} onChange={(event) => setContactPhone(event.target.value)} placeholder="Phone number (include country code)" aria-label="Phone number" type="tel" />
              <button className="save-button" type="submit">Save contact</button>
            </form>
            {contact.phone && (
              <div className="saved-contact">
                <div className="contact-avatar">{contact.name.charAt(0).toUpperCase()}</div>
                <div><strong>{contact.name}</strong><small>{contact.phone}</small></div>
                <button className="call-button" onClick={callContact}><Phone size={15} /> Call</button>
              </div>
            )}
            <p className="emergency-note"><AlertTriangle size={14} /> VoiceMate does not contact emergency services automatically. For immediate danger, call your local emergency number.</p>
          </section>

          <div className="privacy-card">
            <ShieldCheck size={18} />
            <div>
              <strong>Your privacy matters</strong>
              <p>Reminders and contacts stay in this browser. If AI is enabled, your chat message is sent to the configured AI provider through the server.</p>
            </div>
          </div>
        </aside>
      </main>

      <footer>
        <span>© 2026 VoiceMate</span>
        <span><span className="footer-dot" /> {mode === "ai" ? "AI connected" : "Fallback assistant ready"}</span>
      </footer>

      {notice && (
        <div className="toast" role="status">
          <span>{notice}</span>
          <button onClick={() => setNotice("")} aria-label="Dismiss notification">×</button>
        </div>
      )}
    </div>
  );
}
