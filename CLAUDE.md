@AGENTS.md

# Outbound BD

B2B lead generation and cold email outreach agency site. Next.js App Router,
TypeScript, MongoDB via Mongoose, HeroUI + Tailwind CSS, npm. The agency side
is consultation-led — no client accounts, no client dashboard, and no
self-serve ordering or automatic payment flow. Every agency conversion path
ends at a Calendly booking link or the contact form; agreements and
invoicing happen outside the website.

The one deliberate exception is the masterclass feature (see its own section
below): a live, one-off paid masterclass with its own registration, manual
payment verification, and a small protected admin surface. It does not
change the agency site's own no-account, no-checkout model, and it does not
mean the previously-removed generic agency dashboard/auth/ordering system is
coming back — see the note at the end of Architecture.

A second, narrower exception, added in Round 4A and extended in Round 4B: an
internal, sign-in-gated staff tool at `/admin` for managing inbound leads
(the agency's own `Inquiry` documents), paying clients (`Client` documents),
and their payments (`Payment` documents) — dashboards, filterable/paginated
lists, detail pages with status pipelines and private notes, CSV exports.
This is **not** the previously-removed client-facing dashboard/account/
ordering system: a `Client` document is a staff-facing business record
(company, plan, billing terms, notes), never a login — no client, prospect,
or lead ever authenticates against the site anywhere, and there is still no
self-serve payment flow (every `Payment` is manually recorded by staff after
money is actually received elsewhere, e.g. Wise/Payoneer/bank transfer).
See the note at the end of Architecture for how `/admin` relates to
`/masterclass/admin` and to the removed system.

## Stack

- **Framework**: Next.js 16 (App Router, React 19, React Compiler on)
- **Language**: TypeScript, strict mode
- **UI**: HeroUI v3 (`@heroui/react`, `@heroui/styles`) + Tailwind CSS v4
  (CSS-first config — there is no `tailwind.config.js`; theme and plugin
  wiring live in `src/app/globals.css`)
- **Data**: MongoDB via Mongoose for the agency's `Inquiry`, `Client`, and
  `Payment` collections; the masterclass feature uses the native `mongodb`
  driver's `Collection`/`ClientSession` API (via `src/lib/masterclass/db.ts`,
  reusing the same underlying Mongoose connection) for its own collections —
  see Masterclass below.
- **Package manager**: npm

## Architecture

`src`-based layout. The public route group is the marketing site; the
masterclass feature lives in its own top-level `src/app/masterclass` tree,
outside that group:

- `src/app/(public)` — the marketing site: homepage, `/services` index + 4
  service detail pages, `/about`, `/about/founder`, `/how-it-works`,
  `/results`, `/testimonials`, `/pricing`, `/faq`, `/contact`,
  `/privacy-policy`, `/terms-of-service`
- `src/app/api/inquiries` — validates and persists contact-form submissions
- `src/app/masterclass/lead-generation-cold-email` — the masterclass sales
  page, its own layout (own Bengali font stack, own header/footer), legal
  pages, and OG image
- `src/app/masterclass/admin` — protected admin: orders, students,
  enrollments (see Masterclass below)
- `src/app/api/masterclass` — registration and payment-evidence submission
  routes
- `src/app/admin/(panel)` — the agency admin (Round 4A: leads; Round 4B: clients,
  payments, revenue; CRM Phase 1: `leads/board`, `leads/new`,
  `leads/import`, see CRM below): Today (`/admin`), `reports`, `leads`, `clients` (+ `clients/new` for a
  standalone "Add client" not linked to a lead), `payments`, each with a
  list/detail/CSV-export shape (see the note at the end of this section),
  and `account` (signed-in browsers). The `(panel)` group holds the shell
  layout, whose title template makes every tab "<Page> | Outbound BD
  Admin" (pages set only their own name); `src/app/admin/login` sits outside it (see Admin sign-in
  below). URLs have no `(panel)` in them.
- `src/app/admin/(panel)/content` — the site content editors: an index plus one
  page per block (`founder-stats`, `testimonials`, `pricing`) and the
  shared Server Actions in `actions.ts` (see Site content below)
- `src/app/sitemap.ts`, `src/app/robots.ts` — SEO metadata routes
- `src/lib` — `env.ts` (validated `MONGODB_URI`), `public-env.ts` (validated
  `NEXT_PUBLIC_APP_URL`), `mongoose.ts` (connection singleton),
  `inquiry-schema.ts` (Zod schema, shared by the form and the API route),
  `models/inquiry.ts` / `models/client.ts` / `models/payment.ts` (Mongoose
  models), `contact-prefill.ts` (pure function resolving `?service=&plan=`
  query params into form prefill values), `pricing-catalog.ts`
  (managed-plan/one-time-offer data, independent from a `Client`'s own
  `plan`/pricing — see below; its constants are now the TS defaults of the
  `pricing` content block), `normalize-website.ts`
- `src/lib/site-content` — the editable content store: `registry.ts` (one
  entry per block: title, Zod schema, TS default, public paths to refresh),
  `get-site-content.ts` (the cached, never-throwing reader pages use),
  `repository.ts` (server-only reads/writes with version checks),
  `admin.ts` (editor view: values, version, Default/Edited/invalid), and one
  file per block (`founder-stats.ts`, `testimonials.ts`, `pricing.ts`)
  holding its schema, default and read helpers; `models/site-content.ts` is
  the Mongoose model
- `src/lib/masterclass` — registration/payment/admin logic: `env.ts` (the
  registration gate and all masterclass env accessors), `validation.ts`
  (Zod schemas), `turnstile.ts`, `rate-limit.ts`, `registrations-repository.ts`
  / `payment-orders-repository.ts` / `students-repository.ts`,
  `verify-service.ts` (the atomic approve/reject transaction), `email.ts`,
  `meta-capi.ts`
- `src/lib/agency-admin` — the `/admin` agency admin's own logic: `env.ts` /
  `admin-auth.ts` (its own sign-in session check, entirely independent
  of the masterclass admin's; see Admin sign-in), `authorize.ts` (the shared auth-plus-
  origin-check every mutating Server Action calls first — leads, clients,
  and payments actions all reuse this one implementation), `origin.ts`
  (derives the expected request origin from `x-forwarded-host`/`host` +
  `x-forwarded-proto`, never from a fixed configured URL — see its own doc
  comment for why a fixed URL breaks on Preview deployments), `messages.ts`
  (shared action-result message strings, kept out of `actions.ts` files
  since a `"use server"` file may only export async functions),
  `validation.ts` / `clients-validation.ts` / `payments-validation.ts` (Zod
  schemas for filters, status, notes, ids, one file per domain),
  `timezone.ts` (Asia/Dhaka date-range math, including
  `lastNDhakaMonthKeys()` for the dashboard's 6-month revenue series),
  `billing.ts` (`nextBillingDateInDhaka()`), `money.ts` (the one shared
  `formatCents()`/`averageCents()`/`dollarsStringToCents()` — every money
  amount is an integer number of cents end to end; see its own doc comment
  and Money below), `leads-repository.ts` / `clients-repository.ts` /
  `payments-repository.ts` (Mongoose queries), `csv-core.ts` (shared BOM +
  formula-injection-safe CSV primitives) with `csv.ts` / `clients-csv.ts` /
  `payments-csv.ts` on top, `labels.ts` / `clients-labels.ts`, `query.ts`
- `src/components/public` — one component per homepage section, the shared
  `Logo`/`Container`/`Section`/`SectionHeading`/`Button` primitives, and
  `site-config.ts` (nav links, Calendly URL, contact email — see Brand below)
- `src/components/masterclass` — masterclass-only UI: its own
  `MasterclassHeader`/`MasterclassFooter`, the registration form, the
  Turnstile widget, evidence gallery, etc. — deliberately not `SiteHeader`/
  `SiteFooter`, to keep the sales page a single conversion path
- `src/assets/logos` — brand logo/favicon source files, imported into
  `Logo` via static `next/image` imports
- `src/assets/founder`, `src/assets/results` — the founder portrait and the
  two real campaign-evidence screenshots used on the homepage and `/results`

The agency site itself still has no `proxy.ts`/root `middleware.ts`, no
session/role guards, and no client dashboard, client authentication, or
self-serve ordering/checkout — do not reintroduce any of that for the agency
side; if a task seems to call for it, stop and confirm with the user first,
since removing that entire system was a deliberate, explicit decision. This
does **not** apply to the masterclass feature, which is a separate, already-
approved system: it has its own protected admin route (`/masterclass/admin`,
HTTP Basic Auth checked independently by the route layout and by every
mutating Server Action — see `src/lib/masterclass/admin-auth.ts`), its own
registration + manual-payment flow, and its own permanent Student records.
Do not treat the masterclass's registration/payment/admin/Student system as
something to remove or as evidence the agency-wide restriction is being
violated — it is intentional, current, active functionality. Equally, do not
claim or build a student portal, an automatic payment gateway, Programs/
Batches/Sessions, bulk email campaigns, or webinar/Zoom management for the
masterclass — none of that exists; it is explicitly out of scope unless
requested.

**Round 4A decision (agency leads admin at `/admin`).** The same "stop and
confirm first" rule above was deliberately invoked for this one: `/admin`
is a second, independent internal staff tool, in the same category as
`/masterclass/admin` — originally Basic Auth, now its own sign-in session
(see Admin sign-in; never shared with the masterclass admin's
credentials), checked independently by
`src/proxy.ts`, by the `/admin` route layout, and by every mutating Server
Action and every CSV export route handler (see
`src/lib/agency-admin/admin-auth.ts`). It is explicitly **not** a revival of
the removed client-facing dashboard/account/self-serve-ordering system: no
client, prospect, or lead ever logs into it, and it doesn't touch the
masterclass's Student/payment-order data at all.
`tests/routes/masterclass-admin-isolation.test.ts` was updated accordingly —
it now asserts two independently-gated admin surfaces exist (separate
credentials) rather than asserting only one may
exist, while still asserting neither `(public)/admin` nor `src/app/api/admin`
exists (see `tests/routes/removed-routes.test.ts`, unchanged).

**Admin sign-in (`/admin/login`).** `/admin` has a real sign-in page for
the one admin (Masum). Still no sign-up, no team logins, no client logins,
and no password reset. The session is the only way in (Phase 1c removed
the old HTTP Basic Auth, `ADMIN_AUTH_MODE`, the "Use browser sign-in"
link and `/admin/browser-sign-in`; `AGENCY_ADMIN_USER`,
`AGENCY_ADMIN_PASSWORD` and `AGENCY_ADMIN_RATE_LIMIT_SECRET` are read
nowhere, and `tests/routes/agency-admin-page-guard.test.ts` fails if they
come back). `/masterclass/admin` keeps its own Basic Auth
(`MASTERCLASS_ADMIN_*`), untouched. Code in `src/lib/agency-admin/`:

- **Password:** a scrypt hash in `ADMIN_PASSWORD_HASH`
  (`scrypt:N:r:p:salt:hash`, colons because `.env` files expand `$`),
  made by `npm run admin:hash-password` (`password.ts`, run directly by
  Node, so no `server-only` or `@/` imports in it). Email in
  `ADMIN_EMAIL`. A new hash signs every session out (each session stores
  a fingerprint of it).
- **Sessions** (`session.ts`, `adminsessions`): only the SHA-256 of the
  id is stored. Cookie `__Host-obd_admin` (`obd_admin` outside
  production), HttpOnly, Secure, SameSite=Lax, value signed with
  `ADMIN_SESSION_SECRET` (`session-cookie.ts`). 12h idle / 7 days total,
  ending with the browser; "Keep me signed in" is 7 days idle / 30 days
  total. Timeline entries made in a session record "Masum".
- **Checks:** `src/proxy.ts` only verifies the cookie signature (no DB),
  redirects signed-out GETs to `/admin/login?next=`, and lets other
  methods through. Every panel page starts with `requireAdminPage()`
  (`page-guard.ts`; `tests/routes/agency-admin-page-guard.test.ts`
  fails without it), and every action and route handler still calls
  `authorizeAgencyAdminAction()`/`requireAgencyAdmin()`. `next` goes
  through `safeAdminNext()`.
- **Session ends mid-task:** actions answer `SESSION_EXPIRED_MESSAGE`;
  `FormMessage` (and the board and blog editor) show it with "Sign in
  again", which opens the in-place dialog (`session-expired.tsx`) so
  nothing typed is lost.
- **Limits** (`login-throttle.ts`): only failed sign-ins count. 5 per IP
  per 15 min; 20 account-wide per hour locks sign-in for 30 min. The IP
  is stored only as an HMAC keyed with `ADMIN_SESSION_SECRET`. There is
  no per-request limit for a signed-in admin.
- **Alerts** (`login-alert.ts`): new-device sign-in and lockout emails to
  `ADMIN_ALERT_EMAIL` or `CONTACT_NOTIFICATION_EMAIL`.
- **Account page** lists signed-in browsers with sign-out per browser and
  everywhere. `next.config.ts` sends security headers on `/admin`
  (`Referrer-Policy: same-origin`, never `no-referrer`, which makes
  browsers send `Origin: null` and breaks every action's origin check).

**Round 4B (clients, payments, revenue).** Extended `/admin` with `Client`
and `Payment` records and real dashboard revenue figures, under the exact
same auth model as 4A — no new policy exception, since these are still
staff-only business records, not client accounts or a checkout flow. A
`Client` is created only two ways: converting a WON `Inquiry` (from that
lead's own detail page, which also enforces "never a duplicate client for
the same lead" — both in application logic and via a partial unique index
on `Client.sourceInquiryId`), or the standalone "Add client" form at
`/admin/clients/new` for a client who never came through a lead (referral,
LinkedIn, cold email). Every mutating Server Action across leads, clients,
and payments now shares one authorization implementation
(`src/lib/agency-admin/authorize.ts`) rather than three separate copies.
Payments are the one exception to the "notes are append-only" pattern the
rest of `/admin` uses — they can be edited and deleted (manual entry means
typos), with a `window.confirm()` step before delete; the underlying Server
Action still independently re-verifies auth/origin regardless of that
client-side confirmation. Bulk email/automation is out of scope until
Round 4C.

**CRM (Phase 1).** The `Inquiry` collection is the lead list for every
channel, not only the website forms. Same sign-in, same rules: no lead,
client or team member ever logs in (team logins were considered and dropped
for good; "Team" will only ever be a public section on `/about`).

- **Stages:** New, Contacted, Replied, Call booked, Proposal sent, Won,
  Lost (`STATUS_VALUES` / `CLOSED_STATUSES` in `labels.ts`). Won and Lost
  are closed.
- **Deleting leads:** "Delete lead" in the lead page header's More menu
  (`PageHeader` `moreActions`, a menu at every width) and "Delete" in the
  Leads table's bulk actions (current page selection, at most 100). Both
  confirm in `ConfirmDialog` (`ui/confirm-dialog.tsx`) first.
  `deleteLeads()` (`lead-delete.ts`) removes the lead, its `LeadActivity`
  entries and its `filled` entries in import batches. A lead with a
  `Client` (`sourceInquiryId`) is never deleted: the dialog says why, bulk
  skips and counts it. The lead page delete redirects to
  `/admin/leads?deleted=1`.
- **Fields:** `channel` (website-form, cold-email, linkedin, upwork,
  fiverr, referral, other; `MANUAL_CHANNEL_VALUES` are the ones staff can
  pick), `source` (which form, or `manual` / `import`), `domain` (from the
  website, else a non-free email domain — `lead-domain.ts`), and
  `nextFollowUpAt`.
- **Timeline:** every change is a `LeadActivity` document (`status`,
  `note`, `follow-up`, `updated`, `form-resubmitted`, `converted`;
  `actor` is "Masum" (older entries may hold the retired Basic Auth user), or `website` / `migration`). The old `statusHistory`/`notes` arrays on `Inquiry` are
  legacy, kept only so migration 0003 can copy them; new code never writes
  them.
- **Pages:** `/admin/leads` (saved views Open, Due today, New, Won,
  Lost, All as tabs, Open by default; a stage filter turns the stage views
  into All; row checkboxes with bulk "Change stage", confirmed in place
  above one lead, and "Export CSV" of the selection via `?ids=`),
  `/admin/leads/board` (@dnd-kit board with a "Move to…" menu and
  keyboard drag, one column per arrow press; below `md` the columns stack
  into a stage list with "Move to…" only, the grip hidden), `/admin/leads/new`,
  `/admin/leads/[id]` (stage, follow-up, details editor, timeline, convert
  Won to client), `/admin/leads/import`. Overdue follow-ups are on
  Today and `/admin/follow-ups`.
- **Form intake:** every public form goes through `recordFormLead()`
  (`src/lib/lead-intake.ts`). If an open (not Won/Lost) lead has the same
  email, the submission merges into it as a form-resubmitted activity: it
  fills only empty fields and never overwrites. A closed lead gets a new
  lead. The rate limit counts merges too.
- **CSV import:** parsed in the browser (`csv-parse.ts`, no dependency),
  mapped columns only are sent. Dry run first (`previewLeadImport`, writes
  nothing), then commit as one `LeadImportBatch`. Duplicates by email are
  skipped or fill empty fields; same company domain can be skipped. Undo
  removes the batch's leads except any worked on since (other activity or
  a client). Limits: 2,000 rows, 1 MB (the server action body limit is
  about 1 MB).
- **Migration 0003** (`scripts/migrations/0003-crm-leads.ts`) backfills
  `channel`/`domain` and copies the legacy arrays into `leadactivities`.
  It is idempotent: dry run by default, `--apply` to write. Before any
  production migration, back up with
  `scripts/backup-collections.ts inquiries clients` (writes to
  `~/outbound-bd-backups/<timestamp>/`, outside the repo).

**Sending workspace capacity.** The `infrastructure` content block also
holds admin-only capacity settings (total workspaces, reserved for
Outbound BD, active lead pool, a "pause add-on" switch). A `Client` may
have `sendingWorkspace` (`assigned`, `name`, `activeLeads`), edited on the
client detail page. A client uses a workspace while assigned and not
Ended. `src/lib/infrastructure/capacity.ts` decides whether the public
add-on is open: closed when paused, when every client workspace is used,
or when less than one workspace's leads is left in the pool. Closed, the
add-on card shows "Currently full, join the waitlist"; signups go to
`/api/workspace-waitlist` and become leads tagged `workspace-waitlist`
(`recordWaitlistLead()`, merged into an open lead with the same email,
with a `waitlist-joined` activity). Public pages read it through
`getPublicInfrastructure()` (cached, tags `site-content:infrastructure`
and `workspace-capacity`), so they stay static; any Server Action that
changes a client's workspace or the status of a client holding one calls
`refreshWorkspaceCapacity()`. The infrastructure editor shows "Workspaces
used X of N" and "Active leads allocated X of N"; Today shows the first.

**Inbox orders (`/cold-email-inboxes`).** Anyone can request Google
Workspace and Microsoft 365 inboxes and domains. No online payment: the
order becomes a lead, staff send an invoice by hand (Payoneer or Wise).
The ReachInbox workspace is never sold here.

- **Prices** come from the `infrastructure` block: `inboxPriceCents`,
  `inboxMinimum`, `domainPricePerYearCents`, plus `setupFeeCents`,
  `inboxesPerDomainMin` and `inboxesPerDomainMax` (defaults 2000, 3, 5, so
  a block saved before them still reads). `/cold-email-inboxes` is in the
  block's registry `paths`.
- **Rules** (`src/lib/mailbox-order/pricing.ts`, shared by form and
  server): the minimum is on Google + Microsoft together; 500 per
  provider at most. One domain choice per order: bought (ceil(n/max) to
  floor(n/min), at least 1, and the lower bound wins if the upper falls
  below it; suggested ceil(2n/(min+max)) clamped into that range; with 3
  and 5, 5 inboxes = 1 domain, 7 = 2, 10 = 2 to 3) or their own (at least
  ceil(n/max)). Monthly = inboxes x price; first invoice = month + a year
  of bought domains + setup fee. Integer cents.
- **`/api/mailbox-order`** re-validates and re-prices with the DB prices
  (never the browser's), then `recordMailboxOrderLead()`: a new lead
  (source and tag `mailbox-order`) or the open lead with that email (stage
  kept, tag added). Each order is one `mailbox-order` timeline entry with
  its `MO-XXXXXX` reference, totals and the prices used (also as raw
  cents). An identical order within 5 minutes returns the earlier
  reference and writes nothing. Orders count toward the per-IP limit.
- **Emails:** the staff notification (`sendContactNotification`, source
  `mailbox-order`, order rows) and a plain-text customer confirmation
  (`mailbox-order/confirmation-email.ts`, reply-to `CONTACT_EMAIL`), both
  keyed on the reference.
- **Invoiced/paid:** use the lead stages (Proposal sent = invoiced, Won =
  paid), then "Convert to client" and record payments as usual.

**Notification idempotency.** `sendContactNotification()` keys Resend's
idempotency key on `submissionId`, never the lead id:
`recordFormLead()` returns the new lead's id when it creates one, else the
id of the timeline entry the merge wrote; orders use their reference.
Keying on the lead silently dropped the notification for a second
submission merged into the same lead within 24 hours.

**Free tools (`/tools`).** A static hub (`src/components/public/tools-data.ts`)
plus the Email Deliverability Checker at
`/tools/email-deliverability-checker`. The check is DNS only, never HTTP
to the domain (`src/lib/tools/deliverability/`): MX, SPF (one record, at
most 10 lookups, ends ~all/-all), DMARC (quarantine/reject with rua), DKIM
on 12 common selectors. 2s per lookup, 8s total; slow lookups are "timed
out" and left out of the score. Blocklists are off unless
`TOOLS_BLOCKLIST_SPAMHAUS_DBL` / `TOOLS_BLOCKLIST_SURBL` is "true"; off,
the section links to check.spamhaus.org. Score weights: SPF 25, DMARC 25,
DKIM 20, MX 15, blocklists 15, scaled over the sections checked, earned
part by part (`POINTS` in `check.ts`): SPF one record 10, ≤10 lookups 10,
~all/-all 5 (a no-points tip from 8 lookups); DMARC record 10,
quarantine/reject 10, rua 5 (missing rua is a tip: "Pass, with a tip");
DKIM found 20, not found 10; MX 15. Input goes
through `normalizeDomainInput()` (client and server). Results are
`ToolCheck` documents (24h TTL, random `publicId`); the same domain
within 10 minutes reuses the stored result, but only one stored under the
current `SCORING_VERSION` (`result.ts`): bump it whenever points change.
Rate limits use the masterclass
limiter with `TOOLS_RATE_LIMIT_SECRET`: 10 checks / 10 min per IP, 3
reports / hour per email. The PDF report (`@react-pdf/renderer`, built-in
fonts) needs name, email and Turnstile (action `deliverability_report`),
is built from the stored result and sent by email only (Resend; no
download, and a failed send returns an error). `recordToolReportLead()` creates a lead (channel and
source `free-tool`, `tool`, `toolResultId`, `domain`) or updates an
open one without touching its channel; marketing consent is a separate,
optional box and is only ever set, never cleared. Activity type
`tool-report`. /tools is in the footer, not the header (the header is
full at 1024px).

**Admin shell, "the operator's desk" (Phase 2).** The admin is a daily
briefing for running an outbound agency, not a store back office, and must
not look like the kinboekhon admin. Editorial paper and ink: Canvas page,
Canvas alt sidebar, Hairline rules instead of boxes and shadows, Ink text,
Ink muted secondary; terracotta (`action`, `action-hover` on hover: white on
`action-dark` fails AA) only for
the primary action and anything overdue. Playfair for page titles and hero
numbers, Poppins with tabular figures (set on the shell) for the rest.
`src/components/admin/nav-config.ts` is the one nav definition (sidebar,
mobile sheet, tab bar, page eyebrows, "+ New" items): Today; Pipeline
(Leads, Follow-ups); Orders (Inbox orders); Revenue (Clients, Payments);
Growth (Free tools, Content, Blog, Reports); footer Account, View site,
Sign out (a POST). Board and Import are not nav items: the Leads page has
the Table/Board toggle and an Import button. The layout
(`src/app/admin/(panel)/layout.tsx`) is a light sidebar from `lg`, a
sticky top bar (`admin-top-bar.tsx`: global search and `new-menu.tsx`), and
a bottom tab bar below `lg`
(`admin-mobile-tabs.tsx`: Today, Leads, Orders, Clients, More). Sticky bars
inside a page sit at `top-16` to clear the top bar. Follow-ups
(`/admin/follow-ups`), Inbox orders (`/admin/inbox-orders`) and Free tools
(`/admin/free-tools`) are lead lists over the queries in
`src/lib/agency-admin/lead-queues.ts`; `/admin/payments/new` picks a client
then reuses `RecordPaymentForm`; `/admin/clients?billing=week` is active
clients billed in the next 7 Dhaka days (`billingDaysWithin()`).

**Search, mobile and accessibility (Phase 6).**

- **Global search:** `command-palette.tsx` in the top bar. The Search
  button or Ctrl+K / Cmd+K opens a native `<dialog>` with a combobox over a
  grouped listbox (Leads, Clients, Inbox orders by MO- reference, Blog
  posts, 5 each). It fetches `/admin/search?q=` (2 to 100 characters,
  debounced), a route handler that calls `requireAgencyAdmin()` and answers
  `no-store` JSON built by `src/lib/agency-admin/search.ts` (title, one
  line, admin href only). Results are links with `role="option"`; Enter
  clicks the active one, so no router is needed. Signed out it offers
  "Sign in again".
- **Mobile:** `DataTable` rows are cards below `md` (long values wrap
  anywhere), `ListToolbar` filters open as a bottom sheet, `ViewTabs`
  scroll inside their own strip with a fade at the edge, StatCard numbers
  shrink below `sm`. Below `sm` the top bar shows the logo mark only (the
  lockup plus Search and "+ New" overflowed 360px), and the bottom tabs
  always show a label under each icon. Nothing may scroll the page
  sideways at 360px: `tests/visual/admin-viewport.test.tsx` renders every
  panel page in the shell with seeded in-memory data and the real Tailwind
  build, in Playwright's Chromium at 360px and 1280px (Verdana stands in
  for Poppins, being wider), and fails on sideways scroll or a header
  action outside the 16px padding. Add new panel pages to its `ROUTES`.
  `ADMIN_VIEWPORT_SHOTS=<folder>` saves screenshots. Fieldsets in the
  shell get `min-width: 0` (`globals.css`); give a grid `grid-cols-1` or
  `minmax(0,1fr)` tracks, never a bare `1fr` next to long text.
- **Accessibility:** the layout root carries `data-admin-shell`; a base
  layer rule in `globals.css` gives every link, button and field inside it
  a terracotta `:focus-visible` outline. Icon-only buttons need an
  `aria-label` or `sr-only` text. Secondary text is full `text-ink-muted`
  (7:1), never an opacity of it: `/70` and `/80` fall under AA.

**Today and Reports (Phase 3).** `/admin` is Today: the Dhaka date as
eyebrow, "Good morning, Masum" by Dhaka hour (`greeting.ts`). Every
figure is a live query in `src/lib/agency-admin/today-repository.ts`,
never a sample number, and every block has an empty state. Needs you
today: overdue follow-ups, New leads not contacted after 24 hours, inbox
orders waiting for an invoice, active clients billed in the next 7 days;
each uses the same query as the list it links to. Pulse: MRR, collected
this month against MRR as "due", new leads in the last 7 days against
the 7 before (rolling, not calendar weeks), leads moved to Call booked in
7 days (each lead once, from `status` activities), and the 90-day win
rate (leads with a Won or Lost status activity in 90 days that are still
Won or Lost). Charts (`src/components/admin/charts.tsx`, one hue, Ink,
with a table view): pipeline by stage, new leads per day and by channel
over 7 days, collected revenue over 6 months. Free tools: checks from
`ToolDailyCount` (one document per tool per Dhaka day, a number only;
`ToolCheck` expires after 24 hours so it can't be counted), PDF reports
from `tool-report` activities, leads from `FREE_TOOL_LEAD_QUERY`, and
workspaces used. `/api/tools/deliverability-check` adds one per check
answered (a reused result too) through `recordToolCheck()`, which never
throws. `/admin/reports` holds the date-range figures and the source,
stage and UTM breakdowns the old dashboard had.

**Admin UI kit (`src/components/admin/ui`).** Every `/admin` page is built
from these, on brand tokens only (no Tailwind gray/blue palette):
`AdminPage` (widths narrow/default/wide), `PageHeader` (`page-header.tsx`,
a client component: small-caps eyebrow from the nav group unless
`eyebrow` is given, Playfair title, one meta line from `meta` and
`description`, then three action slots: `views` (the Table/Board
switch), `secondaryActions` (Import, Download CSV: inline from `sm`, a
"More" menu below it, one DOM copy) and `actions` (the primary action);
once scrolled under the top bar a compact copy of the title, views and
primary action shows in the top bar's title slot), `SectionHeading`
(small caps on a rule), `Card`/`CardHeader`/`CardBody`,
`DetailList`/`DetailItem`, `DataTable` (cards on mobile, table from `md`,
about 44px rows; `numeric` columns right-aligned; `rowHref` makes a row
click open its record through `ClickableRows`, the primary cell still
holds the link; `selection` adds row checkboxes tied by `form=` to a
bulk form, with `SelectAllCheckbox`), `StageBadge` (dot plus
label, `leads/stage-badge.tsx`), `LeadTable` (`leads/lead-table.tsx`),
`ViewTabs` (saved views as link tabs with counts), `ListToolbar` (every
list's GET form: search, "+ Filter" opening the fields as a popover from
`md` and a bottom sheet below, and one removable chip per filter in
use), `FilterBar` (inline GET form, Reports only), `Pagination`, `EmptyState` (one icon,
one Playfair line, one action), `StatCard` (rule, small-caps label,
Playfair number, `tone="overdue"`, optional `href`), `Badge`,
`adminButtonClass()`, and in `form.tsx`
`Field`/`inputClass`/`selectClass`/`textareaClass`/`FormMessage`. A client form whose selects use
`defaultValue` is keyed on its values, because React resets an uncontrolled
form after its action.

**Detail pages, forms and editors (Phase 5).**

- **Detail pages** (lead, client): `DetailLayout` (`ui/detail-layout.tsx`)
  puts the record in a main column and a right rail from `lg`. Below `lg`
  the rail comes first, as `RailSection`s (`ui/rail-section.tsx`) that fold
  to their title and a one-line summary; a quick action linking to a
  section's `id` unfolds it. A summary must never repeat a field's exact
  text (tests find values by text). `MainSection` is the main column's
  small-caps heading on a rule. The lead page opens with
  `LeadStageStepper` (click a stage to move; Won and Lost ask in place
  first), then quick actions, contact, follow-up, source and channel,
  tags and client in the rail, and the timeline as the main column. The
  client page has plan and billing, contact (edit in a `<details>`) and
  workspace in the rail, and payments, notes and a history built from
  existing dates in the main column.
- **Forms:** one column, `FormSection` (small caps on a rule) for groups,
  errors under each field from the action's `fieldErrors`, and `SaveBar`
  last. `SaveBar` sticks above the bottom tabs on phones; `sticky="phone"`
  (forms) lets it sit inline from `lg`, `sticky="always"` (content and blog
  editors) keeps it at the bottom of the screen everywhere. Put it after
  the form in the DOM so focus order follows the page. A form whose fields
  are uncontrolled and must survive a refused save submits through
  `useSubmitKeepingValues()` (no React form reset).
- **Import** is three steps (`ImportProgress`, `ImportStep` in
  `lead-import-wizard.tsx`): upload, map columns, review and import.
- **Loading:** `loading.tsx` in `(panel)` shows `ListPageSkeleton`; lead and
  client detail show `DetailPageSkeleton` (`ui/skeleton.tsx`).
- **Trap:** an `sr-only` element is absolutely positioned. Inside a
  sideways scroll strip with no positioned ancestor it escapes the strip
  and widens the page, so every `overflow-x-auto` strip is `relative`.

**Money.** Every amount anywhere under `/admin` is stored and handled as an
integer number of cents — never a float. `src/lib/agency-admin/money.ts` is
the one place a dollars-string form input becomes cents
(`dollarsStringToCents()`, via exact string splitting and `BigInt`, never
`Number(dollars) * 100` — that misrounds real values, e.g.
`19.99 * 100 === 1998.9999999999998` in JS) and the one place cents become a
display string (`formatCents()`). Sums (collected revenue, MRR) are plain
integer addition; an average (e.g. revenue per active client) is rounded
exactly once, at display time (`averageCents()`), never earlier. Today
and Reports are careful to distinguish **collected** revenue (from actual
`Payment` records within the month or selected date range) from **MRR** (the sum of
`Client.monthlyAmountCents` across `ACTIVE` clients right now — committed
recurring revenue, not cash in hand) — the two are never the same number and
the UI labels them accordingly.

**Site content (`/admin/content`).** Founder stats, testimonials,
pricing and cold email infrastructure (inbox/domain/workspace prices,
`site-content/infrastructure.ts`) are database content with a TS fallback. Each block is one
`SiteContent` document (`{key, data, version}`); the TS files
(`site-content/founder-stats.ts`, `site-content/testimonials.ts`,
`pricing-catalog.ts`) hold the defaults. Pages read a block with
`getSiteContent(key)`, which never throws: it returns the TS default when
`MONGODB_URI` is unset, nothing is saved, the saved data fails the block's
schema, the DB errors, or the read is slow (5s; 30s during `next build`).
Reads are cached with `unstable_cache` under the tag `site-content:<key>`,
so public pages stay static (`○`/`●`); a save or reset calls `updateTag`
and `revalidatePath` for every path in the block's registry `paths`. If a
new page shows a block, add its path there or it will show stale values.
Saves carry the version the editor loaded, so a stale tab gets a conflict
instead of overwriting someone else's save. Editors use the same agency
admin sign-in, and every action calls `authorizeAgencyAdminAction()`
first.

- **Ids stay in code.** Which testimonials, plans and one-time services
  exist, their ids, and (for pricing) their order, kind, related service,
  category and unit are code-only. Staff edit wording and prices, and can
  reorder or hide testimonials, but can't add or remove entries. Saved lists
  are aligned with the code ids on read (unknown ids dropped, missing ids
  filled from the default), so adding or removing an entry in code never
  invalidates saved content. The plan comparison table
  (`PLAN_COMPARISON_ROWS`) and `MANAGED_OUTREACH_INCLUSIONS` are not
  editable. Pricing money is integer cents, as under Money above.
- **Editing a TS default doesn't change a saved block.** Once a block has
  been saved from `/admin/content`, the site shows the saved values; a
  change to the TS file only shows after that block is reset to defaults.
- **Pass live data, don't read the constants.** Public pages get the live
  catalog with `resolvePricing(await getSiteContent("pricing"))` and pass
  it to the `pricing-catalog.ts` helpers, which take plans/offers as a
  parameter. Don't import `MANAGED_PLANS` etc. into a public page directly.
  The admin "Add client" form does the same: `/admin/clients/new` and the
  lead detail page pass `suggestedMonthlyCentsByPlan(managedPlans)`
  (`src/lib/agency-admin/suggested-monthly-price.ts`) to the form.
- **Adding a block:** a `site-content/<key>.ts` with schema and default, a
  registry entry, `getSiteContent` reads in the pages, a save action, and
  an editor page at `src/app/admin/(panel)/content/<key>/page.tsx` (a registry
  test fails without it).

## Commands

```bash
npm run dev        # start dev server
npm run build       # production build
npm run start        # run the production build
npm run lint          # eslint
npm run typecheck      # tsc --noEmit
npm test                # vitest — schema/API/route tests, isolated mongodb-memory-server
npm run admin:hash-password  # prints an ADMIN_PASSWORD_HASH value (hidden input)
```

Tests never touch the real `MONGODB_URI` — `.env.local` in this checkout
holds the **production** connection string (pulled via `vercel env pull`),
so every DB-backed test file imports `tests/helpers/mongodb-memory-server.ts`
first to point at an isolated in-memory instance instead. See that file's
own comment for why import order matters here.

The same production connection string means **local dev reads and writes
production content**: saving or resetting a block from `/admin/content`
under `npm run dev` changes the live site's data, and a local
`npm run build` bakes in the live saved content. The production
deployment's cached pages only pick up a locally saved change on its next
deploy or the next save/reset made from the production admin. To try an
editor locally, point `MONGODB_URI` at a separate database first.

## Brand

Outbound BD's visual system is ported from masumdev.com (the founder's own
site) — warm paper canvas, terracotta action color, serif Playfair Display
headings over a Poppins body face. Tokens are defined once in
`src/app/globals.css` (`canvas`, `canvas-alt`, `surface`, `accent`,
`accent-ink`, `action`, `action-hover`, `action-dark`, `ink`, `ink-muted`,
`hairline`, `on-dark`, `on-dark-muted` — see
`src/assets/logos/outbound-bd-color-palette.png` for swatches, hex/rgb, and
usage notes). The same file rethemes HeroUI's semantic CSS variables
(`--accent`, `--background`, `--border`, etc.) to this palette via an
unlayered `:root` override, so HeroUI primitives pick up brand colors
automatically — don't hardcode Tailwind's default gray/blue/slate palette,
and don't reintroduce the old navy/royal-blue palette.

Use the `Logo` component (`src/components/public/logo.tsx`) rather than
importing logo assets directly — `surface="canvas"|"dark"` picks the correct
asset for the background it's placed on, and `tone="brand"|"monochrome"`
switches to a flat single-color lockup. Every logo variant is a recolored
PNG (no SVG source exists for the mark) with `unoptimized` set so none of
them depend on Vercel's image-optimization quota.

Every "Book a ..." CTA site-wide reads `STRATEGY_CALL_HREF` /
`STRATEGY_CALL_LABEL` / `STRATEGY_CALL_LINK_PROPS` from
`src/components/public/site-config.ts` — that file's `CALENDLY_URL`
constant is the single place the real booking link lives. Never hardcode a
booking URL or CTA label anywhere else; if `CALENDLY_URL` is ever cleared it
correctly falls back to `/contact` instead of a placeholder/`#`.

**One deliberate exception: `/agencies`.** That landing page's hero
booking button (`src/components/agencies/agency-book-a-call-button.tsx`)
uses the shorter label "Book a call" instead of `STRATEGY_CALL_LABEL`,
because it fits the page's sales tone. This was the user's explicit
decision, so don't "fix" it back to the shared label. It still reads
`STRATEGY_CALL_HREF` / `STRATEGY_CALL_LINK_PROPS`, so the booking URL
itself is never hardcoded there either.

Pricing plan buttons say 'Book a call' by owner decision; do not change to the shared CTA label.

Marketplace badges and icons (`src/components/public/marketplace-links.tsx`) use the site's own colours, never Upwork or Fiverr green: the Upwork badge is a solid terracotta pill, the Fiverr badge an Ink outline pill. Platform logos are black on light backgrounds and white on dark ones. Per Upwork's brand rules the Upwork logo is only ever black or white and at least 18px tall.

## Conventions

- Server-only modules (`src/lib/env.ts`, `src/lib/mongoose.ts`,
  `src/lib/models/inquiry.ts`) must never be imported from a Client
  Component.
- HeroUI v3 has no `HeroUIProvider` and no `tailwind.config.js` — styling
  is wired entirely through `@import "tailwindcss"; @import "@heroui/styles";`
  in `src/app/globals.css`. Don't add either back in.
- Prefer `next/link` for navigation; use the shared `buttonClass`/`ButtonLink`
  from `src/components/public/button.tsx` for button-styled CTAs rather than
  raw `buttonVariants` calls, so tone/size stay consistent site-wide.
- No Express, no self-serve payments — the site is consultation-led;
  pricing shown anywhere is guidance, not a checkout flow.
