import { ChartBarIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { labParameterQuery, trendQuery } from "@/features/patient/api/trends";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { TrendLatestCard } from "@/features/patient/components/trend-latest-card";
import { TrendReadingsCard } from "@/features/patient/components/trend-readings-card";
import { VitalChips } from "@/features/patient/components/vital-chips";
import {
  type HealthTrendKey,
  healthTrend,
  healthTrendOptions,
  isLabKey,
  labMetrics,
} from "@/features/patient/lib/health-trends";

/**
 * The Health page's Trends over the last five years: blood pressure and weight, and HbA1c,
 * haemoglobin and creatinine, found in the test catalogue by name.
 */
export function HealthTrendsPage() {
  const [key, setKey] = useState<HealthTrendKey>("bloodPressure");
  const lab = isLabKey(key) ? labMetrics[key] : null;
  const parameter = useQuery({
    ...labParameterQuery(lab?.search ?? "", lab?.names ?? []),
    enabled: !!lab,
  });
  const parameterId = parameter.data?.id;
  const trend = useQuery({
    ...trendQuery(
      lab
        ? { parameter: parameterId ?? "" }
        : { metric: key === "weight" ? "weight" : "blood_pressure" },
    ),
    enabled: !lab || !!parameterId,
  });

  // No such parameter in the catalogue (or it can't be read): nothing to chart.
  const nothing = !!lab && (parameter.isError || (parameter.isSuccess && !parameterId));
  // Until the parameter is found the trend waits, so this covers both.
  const loading = !nothing && !trend.data && !trend.isError;
  const metric = healthTrend(
    key,
    nothing ? [] : (trend.data?.points ?? []),
    parameter.data ?? null,
    trend.data?.unit ?? null,
  );

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Trends" back={{ to: "/patient/health", label: "Back to Health" }} />
      <VitalChips label="Trend" value={key} options={healthTrendOptions} onChange={setKey} />
      {loading ? (
        <ListSkeleton />
      ) : metric.points.length === 0 ? (
        <PatientEmpty
          icon={<ChartBarIcon />}
          title="Not enough data yet"
          description="Your health trends will appear as more readings and results are added."
        />
      ) : (
        <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
          <TrendLatestCard metric={metric} />
          <TrendReadingsCard metric={metric} />
        </div>
      )}
    </div>
  );
}
