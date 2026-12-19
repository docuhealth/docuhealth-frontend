import type { TrendReading } from "@/features/patient/api/trends";
import {
  bloodPressureStatus,
  type TrendMetric,
  type VitalStatus,
  vitalTrend,
} from "@/features/patient/lib/vitals";

// The Health page's Trends (`GET /api/records/trends/mine`): blood pressure and weight, and
// HbA1c, haemoglobin and creatinine from accepted lab results at any facility. A lab value is
// high or low against the parameter's own reference range, else the usual adult range here (a
// guide only).

export type HealthTrendKey = "bloodPressure" | "weight" | "hba1c" | "haemoglobin" | "creatinine";

export const healthTrendOptions: { value: HealthTrendKey; label: string }[] = [
  { value: "bloodPressure", label: "Blood pressure" },
  { value: "weight", label: "Weight" },
  { value: "hba1c", label: "HbA1c" },
  { value: "haemoglobin", label: "Haemoglobin" },
  { value: "creatinine", label: "Creatinine" },
];

export type LabKey = Exclude<HealthTrendKey, "bloodPressure" | "weight">;

export const isLabKey = (key: HealthTrendKey): key is LabKey =>
  key !== "bloodPressure" && key !== "weight";

/**
 * Each lab value: the test that measures it in the catalogue (`search`), the parameter's names,
 * and the usual range when the catalogue has none.
 */
export const labMetrics: Record<
  LabKey,
  {
    label: string;
    search: string;
    names: string[];
    unit: string;
    band: { low: number; high: number };
  }
> = {
  // Under 5.7 % is the usual non-diabetic range.
  hba1c: {
    label: "HbA1c",
    search: "HbA1c",
    names: ["hba1c"],
    unit: "%",
    band: { low: 4, high: 5.6 },
  },
  // Adult range across sexes, roughly 12–17 g/dL.
  haemoglobin: {
    label: "Haemoglobin",
    search: "Full Blood Count",
    names: ["haemoglobin", "hemoglobin", "hb"],
    unit: "g/dL",
    band: { low: 12, high: 17 },
  },
  creatinine: {
    label: "Creatinine",
    search: "Creatinine",
    names: ["creatinine"],
    unit: "µmol/L",
    band: { low: 60, high: 110 },
  },
};

function bandStatus(value: number, band: { low: number; high: number }): VitalStatus {
  if (value < band.low) return { level: "low", severe: true };
  if (value > band.high) return { level: "high", severe: false };
  return { level: "normal", severe: false };
}

/** A trend from the API's readings, newest first. */
export function healthTrend(
  key: HealthTrendKey,
  readings: TrendReading[],
  lab: { unit: string | null; band: { low: number; high: number } | null } | null = null,
  unit: string | null = null,
): TrendMetric {
  const points = readings.map((reading, index) => ({
    id: `${key}-${index}-${reading.at}`,
    at: reading.at,
    facility: reading.facility,
    values: reading.values,
    value: reading.value,
    status: null as VitalStatus | null,
  }));
  if (!isLabKey(key)) {
    const base = vitalTrend([], key);
    return {
      ...base,
      unit: unit || base.unit,
      points: points.map((point) => ({
        ...point,
        status: key === "bloodPressure" ? bloodPressureStatus(point.value) : null,
      })),
    };
  }
  const metric = labMetrics[key];
  const band = lab?.band ?? metric.band;
  return {
    label: metric.label,
    unit: unit || lab?.unit || metric.unit,
    series: [{ name: metric.label, color: "bg-info-500" }],
    band,
    points: points.map((point) => ({ ...point, status: bandStatus(point.values[0]!, band) })),
  };
}
