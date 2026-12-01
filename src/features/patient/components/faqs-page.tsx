import { HeartbeatIcon, MagnifyingGlassIcon } from "@phosphor-icons/react";
import { useState } from "react";
import { SearchField } from "@/components/dashboard/search-field";
import { FaqList } from "@/features/patient/components/faq-list";
import { PageHeading } from "@/features/patient/components/page-heading";
import { PatientEmpty } from "@/features/patient/components/patient-empty";
import { helpArticles, searchArticles } from "@/features/patient/lib/help-articles";

/** FAQs & help articles: every question with its answer, filtered by the search. */
export function FaqsPage() {
  const [query, setQuery] = useState("");
  const matches = searchArticles(helpArticles, query);
  return (
    <div className="flex flex-col gap-6">
      <PageHeading
        title="FAQs & help articles"
        back={{ to: "/patient/help", label: "Back to Help & support" }}
      />
      <HeartbeatIcon aria-hidden weight="fill" className="size-12 text-error-500" />
      <SearchField
        size="lg"
        label="Search questions"
        placeholder="Search questions"
        value={query}
        onChange={setQuery}
        className="lg:max-w-1/2"
      />
      {matches.length > 0 ? (
        <FaqList articles={matches} columns />
      ) : (
        <PatientEmpty
          icon={<MagnifyingGlassIcon />}
          title="No questions match"
          description="Try other words, or get in touch from Help & support and we’ll answer it."
        />
      )}
    </div>
  );
}
