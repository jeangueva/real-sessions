import { describe, expect, it } from "vitest";
import { phraseCutter, SILENCE_MS, SPEECH_LEVEL } from "@/lib/phrase-input";

const ticks = (ms: number) => Math.round(ms / 50);

describe("cutting the microphone at pauses", () => {
  it("ends a phrase after a pause that follows speech", () => {
    const cutter = phraseCutter();
    const verdicts = [
      ...Array.from({ length: ticks(600) }, () => cutter.push(SPEECH_LEVEL * 2)),
      ...Array.from({ length: ticks(SILENCE_MS) }, () => cutter.push(0)),
    ];
    expect(verdicts.filter(Boolean)).toEqual(["phrase"]);
    expect(verdicts.at(-1)).toBe("phrase");
  });

  it("does not end a phrase at a short breath", () => {
    const cutter = phraseCutter();
    const verdicts = [
      ...Array.from({ length: ticks(500) }, () => cutter.push(0.3)),
      ...Array.from({ length: ticks(400) }, () => cutter.push(0)),
      ...Array.from({ length: ticks(500) }, () => cutter.push(0.3)),
    ];
    expect(verdicts.filter(Boolean)).toEqual([]);
    expect(cutter.heard).toBe(true);
  });

  it("drops silence and a click instead of sending them", () => {
    const cutter = phraseCutter();
    cutter.push(0.5); // a click: 50ms
    const verdicts = Array.from({ length: ticks(8_000) }, () => cutter.push(0));
    expect(verdicts.filter(Boolean)).toEqual(["drop"]);
  });
});
