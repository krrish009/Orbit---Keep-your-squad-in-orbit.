import { useState, useEffect, useRef } from "react";
import { Answer, type Captions } from "@orbit/shared-types";
import { ai, useAI } from "./index";
import { readable } from "../comms/live";
const locales = {
  Hindi: "hi",
  English: "en",
  Punjabi: "pa",
  Spanish: "es",
  French: "fr",
  German: "de",
  Japanese: "ja",
  Tamil: "ta",
};
export function useInterpreter(
  room: string,
  lines: ReturnType<typeof Captions.parse>["lines"],
) {
  const { token } = useAI();
  const [lang, choose] = useState(""),
    [spoken, speak] = useState(false),
    [subtitle, show] = useState(""),
    [issue, warn] = useState("");
  const seen = useRef(new Set<string>()),
    version = useRef(0);
  useEffect(() => {
    const stamp = ++version.current;
    seen.current.clear();
    show("");
    warn("");
    return () => {
      if (stamp === version.current) version.current++;
      if (spoken) window.speechSynthesis?.cancel();
    };
  }, [lang, spoken, room]);
  useEffect(() => {
    if (!lang) return;
    const stamp = version.current;
    const pending = lines.filter((l) => !seen.current.has(l.id));
    if (!pending.length) return;
    const batch = seen.current.size ? pending : pending.slice(-1);
    lines.forEach((l) => seen.current.add(l.id));
    const input = batch
      .map((l) => l.body)
      .join("\n")
      .slice(0, 3800);
    void ai(token, "", {
      room,
      task: "Translate",
      language: lang,
      input,
      consent: true,
    })
      .then((raw) => {
        if (version.current !== stamp) return;
        const { text } = Answer.parse(raw);
        show(text);
        warn("");
        if (!spoken) return;
        const voice = window.speechSynthesis
          ?.getVoices()
          .find(
            (v) =>
              v.localService &&
              v.lang.split("-")[0] === locales[lang as keyof typeof locales],
          );
        if (!voice) {
          warn("Install a local voice for this language.");
          return;
        }
        const line = new SpeechSynthesisUtterance(text);
        line.voice = voice;
        line.lang = voice.lang;
        window.speechSynthesis.speak(line);
      })
      .catch((e) => {
        if (version.current === stamp) warn(readable(e));
      });
  }, [lines, room, lang, spoken, token]);
  const controls = (
    <>
      <label>
        Share live captions with Claude for translation
        <select
          aria-label="Translate captions"
          value={lang}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">Off</option>
          {Object.keys(locales).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      {lang && (
        <label>
          <input
            type="checkbox"
            checked={spoken}
            onChange={(e) => speak(e.target.checked)}
          />
          Read translations aloud on this device · use headphones
        </label>
      )}
    </>
  );
  return { controls, lang, subtitle, issue };
}
