import test from "node:test";
import assert from "node:assert/strict";
import { understand, parseTime } from "../client/src/lib/commands.js";

const now = new Date(2026, 0, 1, 10, 0);

test("emergency phrases in three languages", () => {
  for (const phrase of ["Help me", "Emergency", "मेरी मदद करो", "నాకు సహాయం కావాలి"]) {
    assert.equal(understand(phrase, now).type, "emergency", phrase);
  }
});

test("spoken reminders in three languages are set for 8 pm", () => {
  for (const phrase of ["remind me to take medicine at 8 pm", "रात 8 बजे दवा याद दिलाना", "రాత్రి 8 గంటలకు మందు గుర్తు చేయి"]) {
    const result = understand(phrase, now);
    assert.equal(result.type, "addReminder", phrase);
    assert.equal(new Date(result.at).getHours(), 20, phrase);
  }
});

test("reminder title leaves out the time", () => {
  assert.equal(understand("remind me to take medicine at 8 pm", now).title, "take medicine");
});

test("time without am or pm picks the next occurrence", () => {
  assert.equal(parseTime("at 9", now).getHours(), 21);
  assert.equal(parseTime("at 11", now).getHours(), 11);
  assert.equal(parseTime("no time here", now), null);
});
