import { describe, expect, it } from "vitest";
import { healthTrend } from "@/features/patient/lib/health-trends";

describe("healthTrend", () => {
  it("charts blood pressure as two lines, judged against the target", () => {
    const pressure = healthTrend(
      "bloodPressure",
      [
        { at: "2026-09-25T10:00:00", values: [128, 80], value: "128/80", facility: null },
        { at: "2025-09-25T10:00:00", values: [160, 100], value: "160/100", facility: null },
      ],
      null,
      "mmHg",
    );
    expect(pressure.series.map((series) => series.name)).toEqual(["Systolic", "Diastolic"]);
    expect(pressure.points[0]).toMatchObject({
      value: "128/80",
      values: [128, 80],
      status: { level: "normal" },
    });
    expect(pressure.points[1]?.status).toMatchObject({ level: "high" });
  });

  it("judges a lab value by the parameter's own range, else the usual one", () => {
    const point = { at: "2026-11-13T10:00:00", values: [5.9], value: "5.9", facility: "LUTH" };
    const usual = healthTrend("hba1c", [point]);
    expect(usual).toMatchObject({ label: "HbA1c", unit: "%", band: { low: 4, high: 5.6 } });
    expect(usual.points[0]).toMatchObject({
      facility: "LUTH",
      status: { level: "high", severe: false },
    });
    const own = healthTrend("hba1c", [point], { unit: "%", band: { low: 4, high: 6 } });
    expect(own.points[0]?.status).toEqual({ level: "normal", severe: false });
  });
});
