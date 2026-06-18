# Boston Urban Tours Website

This repository contains the code for **Boston Urban Tours**, a Spanish-language booking website for guided walking tours in Boston and the MIT campus. The application combines a public marketing and reservation experience with authenticated traveler account tools, an administrative operations panel, Stripe payment processing, email notifications, and a MySQL-compatible database accessed through Drizzle ORM.

The site is designed around one primary business goal: let a traveler discover a tour, choose a date, enter party and contact details, complete payment securely, and then manage the booking later if needed. Around that core flow, the project also supports traveler profile management, verified post-tour reviews, cancellation and refund handling, owner notifications, recurring session generation, and admin controls for scheduling and operations.

## What the application does

At a business level, the project serves as the operating system for a small guided-tour business. Public visitors can browse the available walking tours, read descriptions and reviews, inspect itineraries and practical details, and move directly into the reservation flow. Logged-in travelers can view and update their profile, see their existing bookings, request cancellations, and leave reviews after eligible completed tours. Administrators can create and manage sessions, cancel dates, process operational changes, and monitor booking activity from a protected back office.

The application is intentionally full-stack. The frontend and backend live in the same repository and run together through a single Express server. That server exposes the tRPC API used by the React app, receives Stripe webhook events, handles authentication callbacks, and serves the frontend during development and production.

| Area | What it covers |
| --- | --- |
| Public site | Homepage, tour detail pages, About page, SEO metadata, pricing copy, practical information, verified reviews |
| Reservations | Session selection, attendee counts by age group, contact capture, capacity reservation, embedded Stripe checkout |
| Traveler account | Profile editing, booking history, cancellation requests, refund outcomes, review eligibility |
| Admin operations | Schedule management, date blocking, bulk session cancellation, refund-triggered workflows, custom payment links |
| Notifications | Customer emails, owner emails, owner alerts, reminder flows, webhook-driven confirmations |
| Data layer | Tours, sessions, bookings, reviews, cancellation records, notification logs, users |

## Technology stack

The project uses a modern TypeScript stack built around React on the client and Express on the server. tRPC is the contract layer between frontend and backend, which means the UI consumes backend procedures directly rather than calling a handwritten REST API. Drizzle ORM handles schema definition and database queries. Stripe manages checkout and refunds. Manus OAuth provides authentication. Resend powers transactional email delivery when credentials are configured.

| Layer | Main technology |
| --- | --- |
| Frontend UI | React 19, Vite, Tailwind CSS 4, Wouter |
| Shared client/server contracts | tRPC 11, Zod |
| Backend server | Express 4, TypeScript |
| Database | MySQL/TiDB via Drizzle ORM |
| Payments | Stripe Checkout + Stripe webhooks |
| Authentication | Manus OAuth |
| Email | Resend |
| Testing | Vitest, Testing Library, Playwright |

## How the repository is structured

The repository is organized by responsibility. The `client/` directory contains the React application. The `server/` directory contains business logic, API procedures, payment integration, notifications, and test files. The `drizzle/` directory contains the schema and SQL migrations. The `shared/` directory contains constants and helpers used on both sides.

| Path | Purpose |
| --- | --- |
| `client/src/App.tsx` | Top-level route registration and SEO manager wiring |
| `client/src/pages/` | User-facing pages such as Home, TourPage, AccountPage, AboutPage, AdminPage, and embedded checkout |
| `client/src/components/` | Shared UI building blocks such as the public header, review stars, error boundary, and dashboard layout |
| `client/src/lib/` | Frontend helpers such as tRPC client wiring and SEO helpers |
| `server/_core/` | Server bootstrap, auth wiring, environment access, tRPC setup, storage proxy, and Vite integration |
| `server/routers.ts` | Main application router with auth, tours, bookings, reviews, and admin procedures |
| `server/db.ts` | Database access helpers, seeded tour content, and recurring session support |
| `server/stripe.ts` and `server/stripeWebhook.ts` | Stripe client configuration and webhook handling |
| `server/customerEmails.ts` and `server/notifications.ts` | HTML email generation and notification dispatch |
| `drizzle/schema.ts` | Domain schema for users, tours, sessions, bookings, reviews, cancellations, and notification logs |
| `shared/` | Shared booking rules, brand constants, redirect helpers, and type-level utilities |
| `todo.md` | Running implementation history and project task tracker |

## Main pages and user-facing routes

The routing layer lives in `client/src/App.tsx`. It defines a small set of focused routes that map directly to the business flows. Public pages are indexable where appropriate, while account, admin, and payment routes are intentionally marked `noindex` for privacy and operational reasons.

| Route | Purpose |
| --- | --- |
| `/` | Public homepage with hero copy, featured tours, María Olga section, and top-level navigation |
| `/tour/:slug` | Tour detail page with descriptions, itinerary, reviews, session selection, and booking UI |
| `/pago/:bookingReference` | Embedded Stripe checkout page for completing payment |
| `/sobre-nosotros` and `/about-us` | About page with business/contact context |
| `/cuenta` | Authenticated traveler account area for profile and booking management |
| `/admin` and `/admin/:section` | Protected admin area for schedules, bookings, refunds, and operations |
| `/404` | Explicit not-found route |

## Runtime architecture

At runtime, one Express process ties the application together. The server mounts the Stripe webhook endpoint before JSON parsing so Stripe signature validation works correctly. It then registers the storage proxy, OAuth callback routes, and the tRPC middleware under `/api/trpc`. In development, Vite handles frontend serving and hot reloading. In production, the built frontend is served statically by the same backend process.

This means the application behaves like a single deployable unit even though it contains both frontend and backend code. The React UI calls typed tRPC procedures, those procedures call database helpers and services, and the same backend also receives asynchronous events from Stripe.

| Runtime concern | Where it is handled |
| --- | --- |
| HTTP server startup | `server/_core/index.ts` |
| Request context and auth user resolution | `server/_core/context.ts` |
| OAuth callback wiring | `server/_core/oauth.ts` |
| API transport | `server/_core/trpc.ts` and `server/routers.ts` |
| Stripe webhook intake | `server/stripeWebhook.ts` |
| Static or Vite serving | `server/_core/vite.ts` |

## Core business entities

The schema in `drizzle/schema.ts` models the business around tours, scheduled sessions, bookings, cancellations, reviews, and notification history. This is the backbone that makes the operational workflows coherent. Tours hold the evergreen content. Sessions hold scheduled departures and capacity. Bookings tie a user to a tour session and store the customer-facing contact details actually used for that reservation. Cancellation records preserve refund decisions and operational history. Reviews are linked to real bookings so the public review system stays verified.

| Entity | Role in the system |
| --- | --- |
| `users` | Authenticated people in the system, including traveler profile data and admin role |
| `tours` | Public catalog items with descriptions, itinerary, media, pricing, and booking rules |
| `tourSessions` | Time-specific departures with status, capacity, and meeting-point overrides |
| `blockedScheduleDates` | Calendar-level admin blocks that prevent future recurring generation on selected dates |
| `bookings` | Reservation records, pricing breakdown, contact info, Stripe linkage, and status |
| `reviews` | Verified post-tour reviews tied to a real booking and user |
| `bookingCancellations` | Cancellation requests, refund eligibility, refund state, and admin notes |
| `notificationLogs` | Audit trail for customer emails and owner alerts |

## How the public browsing flow works

The public browsing experience starts with `tours.list`, which assembles published tours, review summaries, and a short preview of upcoming sessions. The homepage uses that data to present the two current walking tours. When a user opens a specific tour page, `tours.bySlug` returns richer detail including gallery images, highlights, itinerary items, all upcoming sessions, review summary data, and the individual verified reviews shown on the page.

This keeps the homepage light while making the detail page complete. The tour page is the bridge between content and conversion: it gives travelers enough information to decide, then moves them directly into date selection and booking.

## How booking and payment work

The reservation flow begins on the tour page. The traveler chooses a session, specifies adults, children, and babies, and provides contact information. The backend validates that the session exists, that booking is still open, that the attendee count is valid, and that the traveler has both an email and phone number. Capacity is reserved before payment so the system avoids overselling a departure.

Next, the backend creates a pending booking record and starts a Stripe embedded checkout session. The booking stores the calculated total price, contact details, attendee mix, and a public booking reference. Stripe receives metadata including the booking ID, user ID, customer details, and attendee counts. If checkout creation fails, capacity is released and the pending booking is marked canceled without refund.

When Stripe later sends `checkout.session.completed` to the webhook, the backend promotes the booking from `pending_payment` to `confirmed`, stores the actual amount paid, and sends the related customer and owner notifications. That webhook-driven confirmation step is the source of truth for a successful paid booking.

| Booking step | Main code path |
| --- | --- |
| Session selection and booking UI | `client/src/pages/TourPage.tsx` |
| Pricing and line items | `server/products.ts` |
| Booking creation and checkout session start | `server/routers.ts` → `bookings.createCheckout` |
| Payment confirmation | `server/stripeWebhook.ts` |
| Customer and owner email generation | `server/customerEmails.ts` and `server/emailBranding.ts` |

## How cancellations and refunds work

The project supports both self-service traveler cancellations and admin-initiated operational cancellations. If a confirmed booking is canceled before the free-cancellation window closes, the backend creates a Stripe refund, updates the booking state to refunded, releases capacity, records the cancellation, and sends both customer and owner notifications. If the traveler requests a cancellation too late for automatic refund, the system records it as a request for operational review instead.

Administrators have broader powers. They can cancel sessions or block dates, and those admin actions can trigger refunds for affected bookings even when the traveler would not normally qualify under the self-service window. This design reflects business operations rather than forcing everything through the customer-facing rule set.

## How reviews work

The review system is intentionally constrained to verified travelers. A review is tied to a booking and tour, and the backend checks whether the booking was paid, whether the session has already ended, and whether a review already exists for that tour and user. This prevents fabricated public reviews and keeps the testimonial content tied to actual attendance.

The homepage and tour detail pages display review summaries and review cards, while the account area is where an eligible traveler can submit feedback after the experience has taken place.

## How the admin side works

The admin area is a protected operational console built on the same application stack. It reads from the same tours, sessions, bookings, cancellation, and notification data used elsewhere, but exposes management functions instead of customer-facing content. The schedule tools support manual creation, recurring visibility, date blocking, and session-level cancellation. Booking views expose traveler details, group composition, notes, and refund-related state. Operational actions also trigger the related owner alerts and customer emails so the system stays consistent after changes.

The admin workflow is not a separate backend. It is another consumer of the same typed procedures, protected by role-based authorization. This keeps business rules centralized rather than duplicated across different services.

## Emails and owner notifications

The repository includes branded HTML email generation for both customers and the business owner. Customer emails cover confirmation, reminder, and refund-related communication. Owner emails surface newly confirmed bookings, cancellation requests, and refunds. The owner-facing templates include traveler details so operations can react quickly, including clickable contact information where applicable.

Notification events are also logged in `notificationLogs`, which makes it easier to reason about what was sent, skipped, or failed.

## Seed data and recurring sessions

The project contains seeded tours in `server/db.ts`. These records define the evergreen content for the current public tours, including descriptions, highlights, itinerary, images, base pricing, meeting points, and scheduling defaults. The application ensures seed data exists before serving public tour data, and recurring session helpers extend future availability over time.

This means the project is not just a static brochure site. It behaves more like a lightweight booking platform with opinionated seeded catalog data and operational scheduling logic layered on top.

## Development workflow

The local development flow is standard for this stack. You install dependencies with `pnpm`, run the app in development mode, and apply schema updates through Drizzle. Tests are split between unit/integration coverage in Vitest and browser-level coverage in Playwright.

| Command | Purpose |
| --- | --- |
| `pnpm dev` | Starts the Express server with Vite-powered frontend development |
| `pnpm build` | Builds the frontend and bundles the server |
| `pnpm start` | Runs the built production server |
| `pnpm check` | Runs TypeScript without emitting files |
| `pnpm test` | Runs the Vitest suite |
| `pnpm test:ui` | Runs the Playwright UI suite |
| `pnpm db:push` | Generates and applies Drizzle migrations |

## Environment and integrations

The application expects a configured runtime environment for database access, session security, OAuth, payments, and emails. The server-side environment helper reads the following variables at runtime.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | MySQL/TiDB connection string |
| `JWT_SECRET` | Session cookie signing secret |
| `VITE_APP_ID` | Application identifier used by Manus OAuth |
| `OAUTH_SERVER_URL` | OAuth backend base URL |
| `OWNER_OPEN_ID` | Owner identity used by platform-level owner features |
| `BUILT_IN_FORGE_API_URL` and `BUILT_IN_FORGE_API_KEY` | Platform service access for built-in capabilities |
| `STRIPE_SECRET_KEY` | Stripe server secret key |
| `STRIPE_WEBHOOK_SECRET` | Stripe webhook signing secret |
| `VITE_STRIPE_PUBLISHABLE_KEY` | Stripe publishable key used by the frontend checkout experience |
| `RESEND_API_KEY` | Resend API key for transactional email delivery |
| `RESEND_FROM_EMAIL` | Sender address for transactional emails |

## Testing philosophy

The test suite is designed to protect business-critical workflows rather than only low-level implementation details. Existing coverage focuses on booking and checkout behavior, discount-aware paid totals, customer recovery in Stripe, cancellation and refund flows, homepage and page-level UI rendering, reviews, branding, scheduling logic, and admin operations.

When changing the project, the safest rule is to update tests wherever business behavior changes. This repository already treats user-facing copy, email HTML, and operational workflow details as regression-sensitive, which is useful for a site that mixes content, commerce, and operations.

## Practical orientation for new contributors

If you are new to the codebase, the fastest way to understand it is to start with the route tree in `client/src/App.tsx`, then inspect `server/routers.ts`, and then review `drizzle/schema.ts` and `server/db.ts`. That sequence shows the pages, the backend procedures they call, and the data model those procedures depend on. After that, `client/src/pages/TourPage.tsx`, `server/stripeWebhook.ts`, and `server/customerEmails.ts` will give you a strong understanding of the most important commercial flow in the system.

In short, this repository is a full-stack tour operations app, not just a marketing site. It combines content presentation, reservations, payment processing, traveler account management, reviews, admin scheduling, and operational notifications in one deployable codebase.
