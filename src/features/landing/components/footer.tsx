import { useState } from "react";
import {
  CaretRightIcon,
  InstagramLogoIcon,
  LinkedinLogoIcon,
  XLogoIcon,
  YoutubeLogoIcon,
} from "@phosphor-icons/react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { LandingContainer } from "@/features/landing/components/landing-container";
import { LandingLink } from "@/features/landing/components/landing-link";
import { type LandingHref } from "@/features/landing/lib/href";
import { Reveal } from "@/features/landing/components/motion";
import { FooterWordmark } from "@/features/landing/components/footer-wordmark";
import { SUPPORT_EMAIL, SUPPORT_PHONE, SUPPORT_PHONE_LINK } from "@/lib/support";

const THIS_YEAR = new Date().getFullYear();

const companyLinks: { label: string; href: LandingHref }[] = [
  { label: "About us", href: "/#about" },
  { label: "Mission", href: "/our-mission" },
  { label: "Vision", href: "/our-vision" },
  { label: "News", href: "/docuhealth-news" },
  { label: "DocuHealth API", href: "/docuhealth-api" },
  { label: "Legal Notice", href: "/legal-notice" },
  { label: "Terms and Conditions", href: "/terms-and-conditions" },
  { label: "Privacy policy", href: "/privacy-policy" },
];

/** DocuHealth's accounts, as v1's footer links them (without the share buttons' tracking). */
const socialLinks = [
  {
    icon: <XLogoIcon weight="bold" className="size-6" />,
    href: "https://x.com/docuhealth_ng",
    label: "DocuHealth on X",
  },
  {
    icon: <InstagramLogoIcon className="size-6" />,
    href: "https://www.instagram.com/docuhealthservices",
    label: "DocuHealth on Instagram",
  },
  {
    icon: <LinkedinLogoIcon weight="fill" className="size-6" />,
    href: "https://www.linkedin.com/company/docuhealthservices",
    label: "DocuHealth on LinkedIn",
  },
  {
    icon: <YoutubeLogoIcon weight="fill" className="size-6" />,
    href: "https://www.youtube.com/@Docuhealth_ng",
    label: "DocuHealth on YouTube",
  },
];

const newsletterFieldClassName =
  "flex h-14 flex-col justify-center rounded-lg border border-line bg-card px-3 transition-colors focus-within:border-primary";
const newsletterInputClassName =
  "h-auto rounded-none border-0 bg-transparent p-0 type-body text-fg-heading shadow-none focus-visible:ring-0";

export function Footer() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");

  function handleSubscribe(e: React.FormEvent) {
    e.preventDefault();
    if (!email) return;
    // TODO(api): there's no newsletter endpoint yet; keep what they typed.
    toast.info("Newsletter sign-up isn’t available yet. Please try again soon.");
  }

  return (
    <footer className="bg-fg-heading text-white">
      <LandingContainer className="overflow-hidden pt-16 lg:pt-25">
        <div className="grid grid-cols-1 gap-12 lg:grid-cols-[392px_1fr] lg:gap-32">
          <Reveal className="self-start rounded-xl bg-card p-6 text-fg-heading">
            <h3 className="type-title-xl">
              Subscribe to our
              <br />
              <strong>Newsletter</strong>
            </h3>

            <p className="mt-3 pr-2 type-body-sm-regular text-fg-body">
              Subscribe to our Newsletter to always be the first to receive DocuHealth important
              updates right in your email, we promise not to ever spam you
            </p>

            <form onSubmit={handleSubscribe} className="mt-6 flex flex-col gap-4">
              <label htmlFor="newsletter-name" className={newsletterFieldClassName}>
                <span className="type-caption text-fg-caption uppercase">Your name</span>
                <Input
                  id="newsletter-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={newsletterInputClassName}
                  required
                />
              </label>
              <label htmlFor="newsletter-email" className={newsletterFieldClassName}>
                <span className="type-caption text-fg-caption uppercase">Email address</span>
                <Input
                  id="newsletter-email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className={newsletterInputClassName}
                  required
                />
              </label>
              <Button type="submit" className="mt-2 h-11.5 w-fit gap-2.5 rounded-md px-4">
                <span>Subscribe now</span>
                <CaretRightIcon data-icon="inline-end" className="size-3.5" />
              </Button>
            </form>
          </Reveal>

          <div className="flex flex-col justify-between gap-12">
            <div className="grid grid-cols-1 gap-10 sm:grid-cols-2">
              <div>
                <p className="type-caption-medium text-footer-accent uppercase">Company</p>
                <ul className="mt-5.5 flex flex-col gap-2">
                  {companyLinks.map((link) => (
                    <li key={link.label}>
                      <LandingLink
                        href={link.href}
                        className="type-body-sm-regular text-white transition-colors hover:text-white/70"
                      >
                        {link.label}
                      </LandingLink>
                    </li>
                  ))}
                </ul>
              </div>

              <div>
                <p className="type-caption-medium text-footer-accent uppercase">Contact us</p>
                <div className="mt-5.5 flex flex-col gap-2.5">
                  <a
                    href={SUPPORT_PHONE_LINK}
                    className="type-body-sm-regular text-white transition-colors hover:text-white/70"
                  >
                    {SUPPORT_PHONE}
                  </a>
                  <a
                    href={`mailto:${SUPPORT_EMAIL}`}
                    className="type-body-sm-regular break-all text-white transition-colors hover:text-white/70"
                  >
                    {SUPPORT_EMAIL}
                  </a>
                </div>

                <div className="mt-8 flex flex-wrap items-center gap-4 lg:mt-27">
                  {socialLinks.map((social) => (
                    <a
                      key={social.href}
                      href={social.href}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label={social.label}
                      className="flex size-12.5 items-center justify-center rounded-full border border-white/20 text-white transition-colors hover:border-white hover:bg-white/10"
                    >
                      {social.icon}
                    </a>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
              <p className="max-w-75 type-body-sm-regular text-white/80 italic">
                Our certification and compliance credentials, so you can see the standards we work
                to.
              </p>

              {/* The CAC certificate on top, large enough to read; FHIR and NDPR side by side under it. */}
              <div className="flex w-full max-w-80 shrink-0 flex-col gap-3 sm:w-80">
                <img
                  src="https://res.cloudinary.com/drhfrgahv/image/upload/v1778081304/WhatsApp_Image_2026-05-04_at_08.37.36_g8lo95.jpg"
                  alt="DocuHealth Federal Republic of Nigeria Certificate"
                  width={1280}
                  height={936}
                  loading="lazy"
                  className="h-auto w-full rounded-sm bg-white object-contain"
                />
                <div className="grid grid-cols-2 gap-3">
                  <img
                    src="https://res.cloudinary.com/drhfrgahv/image/upload/v1762777826/docuhealth_fhir_zdtw2p.jpg"
                    alt="DocuHealth FHIR"
                    width={554}
                    height={329}
                    loading="lazy"
                    className="h-28 w-full rounded-sm bg-white object-contain p-2"
                  />
                  <img
                    src="https://res.cloudinary.com/drhfrgahv/image/upload/v1762777839/docuhealth_ndpr_audit_lwqlq8.jpg"
                    alt="DocuHealth NDPR Audit"
                    width={1280}
                    height={1280}
                    loading="lazy"
                    className="h-28 w-full rounded-sm bg-white object-contain"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
        {/* Above the wordmark, which runs off the bottom of the page. */}
        <p className="mt-16 border-t border-white/15 pt-6 type-body-sm-regular text-white/80 lg:mt-20">
          © {THIS_YEAR} DocuHealth Services Limited. All rights reserved.
        </p>
        <FooterWordmark />
      </LandingContainer>
    </footer>
  );
}
