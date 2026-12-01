import { DependantHome } from "@/features/patient/components/dependant-home";
import { PatientHome } from "@/features/patient/components/patient-home";
import { ProxyHome } from "@/features/patient/components/proxy-home";
import { isOther } from "@/features/patient/lib/profiles";
import { useViewedPerson } from "@/features/patient/lib/use-viewed-person";

/** Home: the patient's own, or the home of the dependant or person whose record is showing. */
export function ProfileHome() {
  const viewed = useViewedPerson();
  if (!isOther(viewed)) return <PatientHome />;
  return viewed.kind === "dependant" ? (
    <DependantHome person={viewed} />
  ) : (
    <ProxyHome person={viewed} />
  );
}
