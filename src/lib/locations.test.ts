import { describe, expect, it } from "vitest";
import { getLgasForState, nigerianState, stateItems } from "@/lib/locations";

describe("Nigerian states", () => {
  it("has the 36 states and FCT, each with its LGAs", () => {
    const states = Object.keys(stateItems);
    expect(states).toHaveLength(37);
    expect(states).toContain("FCT");
    expect(states).toContain("Nasarawa");
    expect(states.filter((state) => getLgasForState(state).length === 0)).toEqual([]);
  });

  it("reads older names and any case as the API's spelling", () => {
    expect(nigerianState("Federal Capital Territory")).toBe("FCT");
    expect(nigerianState(" abuja ")).toBe("FCT");
    expect(nigerianState("Nassarawa")).toBe("Nasarawa");
    expect(nigerianState("lagos state")).toBe("Lagos");
    expect(nigerianState("LA")).toBeNull();
    expect(nigerianState("")).toBeNull();
  });
});
