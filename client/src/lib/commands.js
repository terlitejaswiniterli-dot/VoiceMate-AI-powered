// Understands the commands that must work without a network or an AI key.
const EMERGENCY = /\b(help me|emergency|sos)\b|सहायता|बचाओ|मदद करो|मेरी मदद|आपातकाल|సహాయం|కాపాడ|అత్యవసర/i;
const REMIND = /remind|reminder|याद दिला|रिमाइंडर|గుర్తు|రిమైండర్/i;
const DAILY = /every ?day|daily|रोज़|रोज|हर दिन|ప్రతి ?రోజు|రోజూ/i;
const EVENING = /\bp\.?m\b|evening|night|afternoon|शाम|रात|दोपहर|సాయంత్రం|రాత్రి|మధ్యాహ్నం/i;
const MORNING = /\ba\.?m\b|morning|सुबह|ఉదయం|పొద్దున/i;
const TIME = /(\d{1,2})(?:[:.](\d{2}))?\s*(?:a\.?m\.?|p\.?m\.?|o'?clock|बजे|గంటలకు|గంటలకి|గంటలు)|(?:\bat\s+)(\d{1,2})(?:[:.](\d{2}))?(?:\s*[ap]\.?m\b\.?)?|(\d{1,2}):(\d{2})/i;

/** Returns the next Date matching the spoken time, or null. */
export function parseTime(text, now = new Date()) {
  const match = text.match(TIME);
  if (!match) return null;
  let hour = Number(match[1] ?? match[3] ?? match[5]);
  const minute = Number(match[2] ?? match[4] ?? match[6] ?? 0);
  if (hour > 23 || minute > 59) return null;
  const evening = EVENING.test(text);
  const morning = MORNING.test(text);
  if (evening && hour < 12) hour += 12;
  if (morning && hour === 12) hour = 0;
  const at = new Date(now);
  at.setHours(hour, minute, 0, 0);
  // With no am/pm, choose whichever of the two comes first.
  const ambiguous = !evening && !morning && hour >= 1 && hour <= 12;
  while (at <= now) at.setHours(at.getHours() + (ambiguous ? 12 : 24));
  return at;
}

function reminderTitle(text) {
  const title = text
    .replace(TIME, ' ')
    .replace(/\b(please|set|add|a|reminder|remind me|to|for|at|every ?day|daily|in the|tonight|morning|evening|night)\b/gi, ' ')
    .replace(/याद दिलाना|याद दिलाओ|याद दिला दो|रिमाइंडर|सुबह|शाम|रात|दोपहर|रोज़|रोज|हर दिन|को/g, ' ')
    .replace(/గుర్తు చేయండి|గుర్తు చేయి|గుర్తుచేయి|రిమైండర్|ఉదయం|సాయంత్రం|రాత్రి|మధ్యాహ్నం|ప్రతి ?రోజు|రోజూ/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return title || text.trim();
}

export function understand(text, now = new Date()) {
  const t = text.trim();
  if (EMERGENCY.test(t)) return { type: 'emergency' };
  if (REMIND.test(t)) {
    const at = parseTime(t, now);
    if (at) return { type: 'addReminder', title: reminderTitle(t), at: at.getTime(), daily: DAILY.test(t) };
    const asking = /\b(show|read|list|my reminders|what)\b|दिखा|सुना|बताओ|చూపించు|చదువు|ఏమిటి/i.test(t);
    return { type: asking ? 'listReminders' : 'needTime' };
  }
  if (/\b(what.*time|time now)\b|समय क्या|कितने बजे|సమయం ఎంత|టైమ్ ఎంత/i.test(t)) return { type: 'time' };
  if (/\b(date|what day)\b|तारीख|తేదీ/i.test(t)) return { type: 'date' };
  if (/\bmessages?\b|संदेश|मैसेज|సందేశ|మెసేజ్/i.test(t)) return { type: 'messages' };
  if (/^(call|phone|dial)\b|कॉल|फ़ोन करो|ఫోన్ చేయి|కాల్ చేయి/i.test(t)) return { type: 'call', text: t };
  return { type: 'ask', text: t };
}
