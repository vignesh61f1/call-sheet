import { describe, it, expect } from "vitest";
import { normalizeTime, formatTime, timeKey } from "./time";

describe("normalizeTime", () => {
  it("parses 12h am/pm", () => {
    expect(normalizeTime("7am")).toBe("07:00");
    expect(normalizeTime("7:30 pm")).toBe("19:30");
    expect(normalizeTime("12am")).toBe("00:00");
    expect(normalizeTime("12pm")).toBe("12:00");
    expect(normalizeTime("7.30pm")).toBe("19:30");
  });

  it("parses 24h forms", () => {
    expect(normalizeTime("07:30")).toBe("07:30");
    expect(normalizeTime("7:30")).toBe("07:30");
    expect(normalizeTime("0730")).toBe("07:30");
    expect(normalizeTime("1400")).toBe("14:00");
    expect(normalizeTime("7")).toBe("07:00");
  });

  it("rejects nonsense", () => {
    expect(normalizeTime("")).toBe("");
    expect(normalizeTime("25:00")).toBe("");
    expect(normalizeTime("7:99")).toBe("");
    expect(normalizeTime("lunch")).toBe("");
  });
});

describe("formatTime", () => {
  it("renders friendly 12h", () => {
    expect(formatTime("07:30")).toBe("7:30 AM");
    expect(formatTime("19:30")).toBe("7:30 PM");
    expect(formatTime("00:00")).toBe("12:00 AM");
    expect(formatTime("12:00")).toBe("12:00 PM");
  });
  it("falls back for empty", () => {
    expect(formatTime("")).toBe("—");
  });
});

describe("timeKey", () => {
  it("orders by minutes", () => {
    expect(timeKey("07:30")).toBe(450);
    expect(timeKey("00:00")).toBe(0);
    expect(timeKey("")).toBe(Number.MAX_SAFE_INTEGER);
  });
  it("sorts empties last", () => {
    const rows = ["14:00", "", "07:30"].sort((a, b) => timeKey(a) - timeKey(b));
    expect(rows).toEqual(["07:30", "14:00", ""]);
  });
});
