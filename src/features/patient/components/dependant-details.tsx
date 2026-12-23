import { UserIcon } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ListSkeleton } from "@/components/dashboard/skeletons";
import { dependantsQuery, heldProxiesQuery } from "@/features/patient/api/family";
import { dependantExtrasQuery, formerDependantsQuery } from "@/features/patient/api/pending-family";
import { DependantGrowthCard } from "@/features/patient/components/dependant-growth-card";
import { DependantVaccineDue } from "@/features/patient/components/dependant-vaccine-due";
import { FamilyDetailsDialog } from "@/features/patient/components/family-details-dialog";
import { FamilyProfileCard } from "@/features/patient/components/family-profile-card";
import { FormerDependantDetails } from "@/features/patient/components/former-dependant-details";
import { OwnLoginCard } from "@/features/patient/components/own-login-card";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { Tag } from "@/features/patient/components/tag";
import { dated } from "@/features/patient/lib/dated";
import {
  GENDERS,
  ageWords,
  dependantRelation,
  grantFrom,
  relationshipLabel,
  yesNo,
} from "@/features/patient/lib/family";
import { ownLoginFor } from "@/lib/own-login";

/**
 * One dependant: who they are to the patient, their own login once they're 13, the vaccines they're due, and how they're growing.
 * Their details add how the patient is related to them, and whether the patient is their primary
 * contact and can consent to their treatment.
 */
export function DependantDetails({ hin }: { hin: string }) {
  const { data, isError } = useQuery(dependantsQuery());
  // TODO(api): photo, due vaccines and growth are pending data (api/pending-family.ts).
  const extras = useQuery(dependantExtrasQuery()).data ?? [];
  const former = useQuery(formerDependantsQuery()).data?.find((each) => each.hin === hin);
  const held = useQuery(heldProxiesQuery());
  const [showDetails, setShowDetails] = useState(false);
  const dependant = data?.find((candidate) => candidate.hin === hin);
  const extra = extras.find((candidate) => candidate.hin === hin);
  const ownLogin = dependant && !extra?.hasOwnLogin ? ownLoginFor(dependant.dob) : null;
  const back = { to: "/patient/family" as const, label: "Back to Family & proxy" };

  return (
    <div className="flex flex-col gap-6">
      <PageHeading title={dependant?.name ?? former?.name ?? "Dependent"} back={back} />
      {(!data && !isError) || (former && held.isPending) ? (
        <ListSkeleton />
      ) : former && !dependant ? (
        <FormerDependantDetails person={former} grant={grantFrom(held.data ?? [], hin)} />
      ) : !dependant ? (
        <PatientEmpty
          icon={<UserIcon />}
          title="Dependent not found"
          description="They may no longer be linked to your account."
        />
      ) : (
        <>
          <FamilyProfileCard
            name={dependant.name}
            photoUrl={extra?.photoUrl}
            detail={[
              dependantRelation(dependant),
              ageWords(dependant.dob),
              `HIN ${dependant.hin}`,
            ].join(" · ")}
            status={
              extra?.hasOwnLogin ? (
                <Tag tone="success">Adolescent</Tag>
              ) : (
                ownLogin && <Tag tone="info">{ownLogin.change}</Tag>
              )
            }
            onOpen={() => setShowDetails(true)}
          />
          {ownLogin && (
            <OwnLoginCard dependant={dependant} photoUrl={extra?.photoUrl} ownLogin={ownLogin} />
          )}
          {extra?.vaccinesDue.map((vaccine) => (
            <DependantVaccineDue
              key={vaccine.name}
              name={vaccine.name}
              dueBy={vaccine.dueBy}
              where={vaccine.where}
            />
          ))}
          <DependantGrowthCard name={dependant.firstName} growth={extra?.growth ?? null} />
          {showDetails && (
            <FamilyDetailsDialog
              title={dependant.name}
              description="Your dependent’s details."
              rows={[
                ["HIN", dependant.hin],
                ["Date of birth", dated(dependant.dob)],
                ["Age", ageWords(dependant.dob)],
                ["Gender", GENDERS[dependant.gender] ?? null],
                [
                  "Your relationship",
                  dependant.relationship ? relationshipLabel(dependant.relationship) : null,
                ],
                ["Primary contact", yesNo(dependant.isPrimaryContact)],
                ["Can consent to treatment", yesNo(dependant.canConsent)],
              ]}
              onClose={() => setShowDetails(false)}
            />
          )}
        </>
      )}
    </div>
  );
}
