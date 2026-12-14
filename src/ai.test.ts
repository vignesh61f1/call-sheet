import { describe, it, expect } from "vitest";
import { coerceScenes, coerceCast, extractJson } from "./ai";

describe("coerceScenes", () => {
  it("maps loose AI output into clean scenes", () => {
    const scenes = coerceScenes([
      { number: "12", description: "INT. KITCHEN - DAY", time: "8:00 am" },
      { scene: "4", desc: "EXT. STREET - NIGHT", start: "21:30" },
    ]);
    expect(scenes).toHaveLength(2);
    expect(scenes[0]).toMatchObject({ number: "12", description: "INT. KITCHEN - DAY", time: "08:00" });
    expect(scenes[1]).toMatchObject({ number: "4", description: "EXT. STREET - NIGHT", time: "21:30" });
    expect(scenes[0].id).toBeTruthy();
  });

  it("auto-numbers and tolerates junk / non-arrays", () => {
    const scenes = coerceScenes([{ description: "Drone shot" }, null, 5, {}]);
    expect(scenes).toHaveLength(1);
    expect(scenes[0].number).toBe("1");
    expect(coerceScenes("nope" as unknown)).toEqual([]);
    expect(coerceScenes(undefined)).toEqual([]);
  });
});

describe("coerceCast", () => {
  it("maps loose AI output into clean cast rows", () => {
    const cast = coerceCast([
      { name: "Aisha Khan", character: "Detective Rao", callTime: "6am" },
      { actor: "Marco Vitale", role: "The Stranger", call: "08:45" },
    ]);
    expect(cast).toHaveLength(2);
    expect(cast[0]).toMatchObject({ name: "Aisha Khan", character: "Detective Rao", callTime: "06:00" });
    expect(cast[1]).toMatchObject({ name: "Marco Vitale", character: "The Stranger", callTime: "08:45" });
  });

  it("drops empty rows", () => {
    expect(coerceCast([{}, { name: "" }])).toEqual([]);
  });
});

describe("extractJson", () => {
  it("parses clean and fenced / prose-wrapped JSON (Claude-style replies)", () => {
    expect(extractJson('{"scenes":[]}')).toEqual({ scenes: [] });
    expect(extractJson('```json\n{"title":"X"}\n```')).toEqual({ title: "X" });
    expect(extractJson('Here you go:\n{"ok":true} — enjoy')).toEqual({ ok: true });
  });
  it("throws on non-JSON", () => {
    expect(() => extractJson("no json here")).toThrow();
  });
});
