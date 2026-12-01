import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FieldLabel } from "@/components/ui/field";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { FlagIcon } from "@/features/patient/components/flag-icon";
import { type LanguageChoice, saveLanguage, savedLanguage } from "@/features/patient/lib/settings";

// TODO(api): no language preference in the API, so the choice is kept on this browser only.

const options: { value: LanguageChoice; label: string; flag?: "us" | "gb" }[] = [
  { value: "app", label: "Use app language" },
  { value: "en-US", label: "English (United States)", flag: "us" },
  { value: "en-GB", label: "English (United Kingdom)", flag: "gb" },
];

/** Language: the app's own, or English (US or UK); Done keeps the choice. */
export function SettingsLanguageTab() {
  const [choice, setChoice] = useState(savedLanguage);

  return (
    <section aria-label="Language" className="flex max-w-xl flex-col gap-6">
      <RadioGroup
        aria-label="Language"
        value={choice}
        onValueChange={(value) => setChoice(value as LanguageChoice)}
        className="flex flex-col gap-0 divide-y rounded-xl border bg-card"
      >
        {options.map((option) => (
          <FieldLabel
            key={option.value}
            htmlFor={`language-${option.value}`}
            className="flex items-center gap-3 px-4 py-3.5 font-normal"
          >
            {option.flag && <FlagIcon country={option.flag} />}
            <span className="flex-1 type-body-sm-regular text-fg-heading">{option.label}</span>
            <RadioGroupItem value={option.value} id={`language-${option.value}`} />
          </FieldLabel>
        ))}
      </RadioGroup>
      <Button
        type="button"
        onClick={() =>
          saveLanguage(choice)
            ? toast.success("Your language is saved.")
            : toast.error("Your browser didn’t let us save that. Check its site settings.")
        }
        className="h-11 w-full px-5 type-heading-sm sm:w-40"
      >
        Done
      </Button>
    </section>
  );
}
