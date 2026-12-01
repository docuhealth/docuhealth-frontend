import { ChartLineUpIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { dependantExtrasQuery } from "@/features/patient/api/pending-family";
import { profileExtrasQuery } from "@/features/patient/api/pending-profiles";
import { GrowthLineChart } from "@/features/patient/components/growth-line-chart";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { Tag } from "@/features/patient/components/tag";
import { TrendChart } from "@/features/patient/components/trend-chart";
import { TrendPeriodSwitch } from "@/features/patient/components/trend-period-switch";
import { growthBuckets, percentileLabel } from "@/features/patient/lib/family";
import { headBuckets, isOther, type ViewedPerson } from "@/features/patient/lib/profiles";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";
import type { TrendBucket } from "@/features/patient/lib/vitals";

type Measure = "weight" | "height" | "bmi" | "head";

const measures: { value: Measure; label: string }[] = [
  { value: "weight", label: "Weight" },
  { value: "height", label: "Height" },
  { value: "bmi", label: "BMI" },
  { value: "head", label: "Head" },
];

const names: Record<Measure, string> = {
  weight: "Weight",
  height: "Height",
  bmi: "BMI",
  head: "Head circumference",
};

const series = [{ name: "Reading", color: "bg-info-500" }];

/**
 * A dependant's growth: weight, height and BMI as a bar per year of age, and head circumference
 * as a line over the WHO typical range. TODO(api): growth is pending data (pending-family.ts for
 * weight, height and BMI; pending-profiles.ts for head circumference).
 */
export function GrowthPage() {
  const viewed = useViewedPerson();
  if (viewed === "loading") return <ListSkeleton />;
  if (!isOther(viewed) || viewed.kind !== "dependant") {
    return (
      <div className="flex flex-col gap-6">
        <PageHeading title="Growth" back={{ to: "/patient/family", label: "Back to Family" }} />
        <PatientEmpty
          icon={<ChartLineUpIcon />}
          title="Growth is kept for your dependents"
          description="Switch to a dependent’s record from your photo at the top to see how they’re growing."
        />
      </div>
    );
  }
  return <DependantGrowth person={viewed} />;
}

function DependantGrowth({ person }: { person: ViewedPerson }) {
  const family = useQuery(dependantExtrasQuery());
  const profile = useQuery(profileExtrasQuery(person.hin));
  const [measure, setMeasure] = useState<Measure>("weight");
  const first = person.firstName;
  const growth = family.data?.find((each) => each.hin === person.hin)?.growth;
  const head = profile.data?.headCircumference ?? null;

  const metric: {
    unit: string;
    percentile: number | null;
    buckets: TrendBucket[];
  } | null =
    measure === "head"
      ? head && { unit: head.unit, percentile: head.percentile, buckets: headBuckets(head) }
      : growth
        ? {
            unit: growth[measure].unit,
            percentile: growth[measure].percentile,
            buckets: growthBuckets(growth[measure]),
          }
        : null;
  const latest = metric?.buckets.at(-1);
  const name = names[measure];
  const loading = family.isPending || profile.isPending;

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title="Growth" back={{ to: "/patient", label: `Back to ${first}’s record` }} />
      <div>
        <TrendPeriodSwitch value={measure} options={measures} onChange={setMeasure} />
      </div>
      {loading ? (
        <ListSkeleton />
      ) : (
        <section aria-label={name} className="flex flex-col gap-4 rounded-xl border bg-card p-4">
          {metric && latest ? (
            <>
              <div className="flex flex-col gap-1">
                <p className="flex flex-wrap items-center gap-3 type-accent-h1 text-fg-heading">
                  <span>
                    {latest.values[0]}{" "}
                    <span className="type-accent-h4 text-fg-caption">{metric.unit}</span>
                  </span>
                  {metric.percentile !== null && (
                    <Tag tone="success">{percentileLabel(metric.percentile)}</Tag>
                  )}
                </p>
                <p className="type-caption text-fg-caption">
                  {name} · {latest.longLabel}
                </p>
              </div>
              {measure === "head" && head ? (
                <>
                  <GrowthLineChart
                    buckets={metric.buckets}
                    band={head.typical}
                    unit={metric.unit}
                    caption={`${first}’s head circumference by age`}
                  />
                  {head.typical && (
                    <p className="rounded-md bg-info-100 px-3 py-2 type-caption text-info-700">
                      Shaded area: WHO typical range for {first}’s age and sex.
                    </p>
                  )}
                </>
              ) : (
                <TrendChart
                  key={measure}
                  buckets={metric.buckets}
                  series={series}
                  band={null}
                  unit={metric.unit}
                  caption={`${first}’s ${name.toLowerCase()} by age`}
                />
              )}
            </>
          ) : (
            <p className="py-10 text-center type-body-sm-regular text-fg-caption">
              No {measure === "bmi" ? "BMI" : name.toLowerCase()} readings yet.
            </p>
          )}
        </section>
      )}
    </div>
  );
}
