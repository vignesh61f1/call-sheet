import { describe, it, expect } from "vitest";
import { parseScenes, sceneTags } from "./parser";

describe("parseScenes", () => {
  it("parses a mixed-format scene list", () => {
    const text = [
      "1 - INT. KITCHEN - DAY - 8:00am",
      "Scene 2: Car chase on the bridge, 14:30",
      "3. Rooftop confrontation @ 6pm",
    ].join("\n");

    const scenes = parseScenes(text);
    expect(scenes).toHaveLength(3);

    expect(scenes[0].number).toBe("1");
    expect(scenes[0].time).toBe("08:00");
    expect(scenes[0].description).toBe("INT. KITCHEN - DAY");

    expect(scenes[1].number).toBe("2");
    expect(scenes[1].time).toBe("14:30");
    expect(scenes[1].description).toBe("Car chase on the bridge");

    expect(scenes[2].number).toBe("3");
    expect(scenes[2].time).toBe("18:00");
    expect(scenes[2].description).toBe("Rooftop confrontation");
  });

  it("ignores blank lines and keeps order", () => {
    const scenes = parseScenes("1 Opening 9am\n\n\n2 Closing 5pm");
    expect(scenes.map((s) => s.number)).toEqual(["1", "2"]);
  });

  it("auto-numbers lines without a scene number", () => {
    const scenes = parseScenes("Breakfast scene 0730\nLunch rush 1200");
    expect(scenes[0].number).toBe("1");
    expect(scenes[0].time).toBe("07:30");
    expect(scenes[0].description).toBe("Breakfast scene");
    expect(scenes[1].number).toBe("2");
    expect(scenes[1].time).toBe("12:00");
  });

  it("handles missing times gracefully", () => {
    const scenes = parseScenes("4. Establishing drone shot of city");
    expect(scenes).toHaveLength(1);
    expect(scenes[0].number).toBe("4");
    expect(scenes[0].time).toBe("");
    expect(scenes[0].description).toBe("Establishing drone shot of city");
  });

  it("returns empty for empty input", () => {
    expect(parseScenes("")).toEqual([]);
    expect(parseScenes("   \n  \n")).toEqual([]);
  });
});

describe("sceneTags", () => {
  it("derives INT/EXT and DAY/NIGHT from a heading", () => {
    expect(sceneTags("INT. KITCHEN - DAY")).toEqual({ ie: "INT", dn: "D" });
    expect(sceneTags("EXT. ROOFTOP - NIGHT")).toEqual({ ie: "EXT", dn: "N" });
    expect(sceneTags("EXT. PROMENADE - DAWN")).toEqual({ ie: "EXT", dn: "D" });
    expect(sceneTags("INT./EXT. CAR - DUSK")).toEqual({ ie: "I/E", dn: "N" });
  });
  it("leaves blanks when the heading doesn't say", () => {
    expect(sceneTags("Car chase on the bridge")).toEqual({ ie: "", dn: "" });
    expect(sceneTags("")).toEqual({ ie: "", dn: "" });
  });
});
