import { useNavigate } from "@tanstack/react-router";
import { FamilyProfileCard } from "@/features/patient/components/family-profile-card";
import { Tag } from "@/features/patient/components/tag";
import { useLifeStage } from "@/features/patient/lib/use-life-stage";
import { usePatient } from "@/features/patient/lib/use-patient";

/** The signed-in teen's own card at the top of their privacy pages. */
export function OwnProfileCard({
  you = false,
  opensSettings = false,
}: {
  /** "(you)" after the name, where other people are listed too. */
  you?: boolean;
  opensSettings?: boolean;
}) {
  const navigate = useNavigate();
  const stage = useLifeStage();
  const { name, hin } = usePatient();
  return (
    <FamilyProfileCard
      name={name}
      you={you}
      detail={hin ? `HIN · ${hin}` : ""}
      status={stage?.stage === "teen" && <Tag tone="success">Adolescent</Tag>}
      onOpen={opensSettings ? () => void navigate({ to: "/patient/settings" }) : undefined}
    />
  );
}
