import { buttonClass } from "@/components/public/button";
import { Container } from "@/components/public/container";
import { fieldClass } from "@/components/public/form-fields";
import { ShieldIcon } from "@/components/public/icons";
import { DELIVERABILITY_CHECKER_HREF } from "@/components/public/site-config";
import { DOMAIN_QUERY_PARAM } from "@/lib/tools/domain-input";

/**
 * Homepage teaser for the free deliverability checker, right after the proof
 * bar. A plain GET form (no JavaScript, so the homepage stays static): it
 * sends the visitor to the checker with ?domain=..., which validates the
 * value and runs the check there.
 */
export function HomeDeliverabilityCheckSection() {
  return (
    <section id="deliverability-check" aria-labelledby="home-deliverability-heading" className="bg-canvas pt-12 md:pt-16">
      <Container>
        <div
          className="bg-ink dot-grid relative overflow-hidden rounded-3xl px-6 py-9 sm:px-10 md:py-11 lg:px-12"
          data-reveal
        >
          <div className="grid items-center gap-8 lg:grid-cols-[1fr_1.05fr] lg:gap-12">
            <div>
              <p className="text-on-dark-muted flex items-center gap-3 text-xs font-semibold tracking-[0.18em] uppercase">
                <ShieldIcon width={16} height={16} aria-hidden="true" className="text-action-dark" />
                Free tool
              </p>
              <h2
                id="home-deliverability-heading"
                className="font-heading text-on-dark mt-4 text-3xl leading-tight tracking-tight text-balance md:text-4xl"
              >
                Is your domain ready to send?
              </h2>
              <p className="text-on-dark-muted mt-3 text-base leading-relaxed">
                Check SPF, DKIM, DMARC and MX free in 10 seconds
              </p>
            </div>

            <form
              action={DELIVERABILITY_CHECKER_HREF}
              method="get"
              className="flex flex-col gap-3 sm:flex-row"
              data-testid="home-deliverability-form"
            >
              <label htmlFor="home-domain" className="sr-only">
                Your domain
              </label>
              <input
                id="home-domain"
                name={DOMAIN_QUERY_PARAM}
                type="text"
                required
                inputMode="url"
                autoComplete="url"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="yourcompany.com"
                className={`${fieldClass} min-w-0 flex-1`}
              />
              <button type="submit" className={buttonClass({ tone: "onDark", size: "lg", className: "w-full shrink-0 sm:w-auto" })}>
                Check my domain
              </button>
            </form>
          </div>
        </div>
      </Container>
    </section>
  );
}
