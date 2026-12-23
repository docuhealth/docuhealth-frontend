import {
  CaretRightIcon,
  EnvelopeSimpleIcon,
  HandshakeIcon,
  PhoneIcon,
} from "@phosphor-icons/react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { LandingContainer } from "@/features/landing/components/landing-container";
import { SectionHeading } from "@/features/landing/components/section-heading";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_LINK } from "@/lib/support";
import { cn } from "@/lib/utils";
import { RevealGroup, RevealItem } from "@/features/landing/components/motion";
import { liftOnHover } from "@/features/landing/lib/motion";

const contactChannels = [
  {
    icon: PhoneIcon,
    label: "CALL US",
    value: SUPPORT_PHONE,
    description: "Speak to our team about DocuHealth and your Health Identification Number.",
    descriptionClassName: "max-w-80",
    action: {
      label: "Call Now",
      href: SUPPORT_PHONE_LINK,
      isLink: false,
    },
  },
  {
    icon: EnvelopeSimpleIcon,
    label: "EMAIL US",
    value: SUPPORT_EMAIL,
    description: "Send us your questions and we will point you in the right direction.",
    descriptionClassName: "max-w-80",
    action: {
      label: "Email support",
      href: `mailto:${SUPPORT_EMAIL}`,
      isLink: false,
    },
  },
  {
    icon: HandshakeIcon,
    label: "PARTNERSHIPS AND COLLABORATIONS",
    value: "admin@docuhealthservices.net",
    description:
      "For hospitals, clinics, pharmacies and entities that want to partner with DocuHealth.",
    descriptionClassName: undefined,
    action: {
      label: "Partner with us",
      to: "/hospital/register",
      isLink: true,
    },
  },
] as const;

export function ContactSection() {
  return (
    <LandingContainer id="contact" className="py-20 lg:py-40">
      <SectionHeading
        title={
          <>
            Contact <strong>Us</strong>
          </>
        }
        description="Questions about DocuHealth, or ready to work with us? Reach the right team directly."
        descriptionClassName="max-w-120"
      />

      <RevealGroup className="mt-11 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {contactChannels.map((channel) => {
          const Icon = channel.icon;
          return (
            <RevealItem
              as="article"
              key={channel.label}
              className={cn(
                "flex flex-col items-start rounded-lg bg-card p-5 shadow-card",
                liftOnHover,
              )}
            >
              <span className="flex size-10 items-center justify-center rounded-md bg-primary/10 text-primary">
                <Icon className="size-5" />
              </span>

              <p className="mt-7.5 type-body-sm-medium text-fg-caption">{channel.label}</p>
              <p className="mt-2.5 type-title-sm wrap-anywhere text-fg-heading sm:type-title-lg">
                {channel.value}
              </p>
              <p className={cn("mt-2 type-body-tight text-fg-body", channel.descriptionClassName)}>
                {channel.description}
              </p>

              <Button asChild className="mt-7.5 h-11.5 gap-2.5 rounded-md px-4">
                {channel.action.isLink ? (
                  <Link to={channel.action.to}>
                    {channel.action.label}
                    <CaretRightIcon data-icon="inline-end" className="size-3.5" />
                  </Link>
                ) : (
                  <a href={channel.action.href}>
                    {channel.action.label}
                    <CaretRightIcon data-icon="inline-end" className="size-3.5" />
                  </a>
                )}
              </Button>
            </RevealItem>
          );
        })}
      </RevealGroup>
    </LandingContainer>
  );
}
