# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Checkmarble internal staff only — the team that onboards new customers and
operates the Marble platform (onboarding / customer success / support /
engineering). The primary situation is provisioning a new customer
**organization** and then managing it over its lifetime. This surface is never
exposed to customers or to self-hosting super-admins; it is an internal
operator console.

## Product Purpose

The backoffice is the internal control plane for Marble, Checkmarble's fraud /
AML transaction-monitoring and decisioning platform. It lets Checkmarble
operators create and administer the customer organizations that run on Marble:
standing up a new org, seeding its data model, managing its users and roles,
toggling gated features, and managing licences. Success is an operator completing a provisioning or administration
task quickly and correctly, without touching a database or asking an engineer.

## Positioning

Not a market-facing product — its value is operational leverage for the
Checkmarble team. The distinctive mechanism is **spec-driven organization
provisioning**: an operator can stand up a fully configured org from a single
JSON import spec that declares org settings (timezone, sanctions threshold /
limit), admin users, the full data model (tables, fields, links), and optional
seeding (ingestion row counts and generated decisions) — or start from a
template, or create an empty org by name. This turns customer onboarding from a
manual, multi-system setup into a reviewable, repeatable artifact.

## Operating Context

- Operators work against a running Marble backend via the backoffice API
  (`marble-api` backoffice client) with token-based auth; deployments may use an
  OIDC provider.
- Data these operators reason about: organizations, users, roles, feature
  access, data-model tables/fields/links, ingestion seeds, and decisions.

## Capabilities and Constraints

- **Organization settings** is in scope but not built: the route exists and
  its content is undecided. Treat it as a committed surface to design, not
  scaffolding to ignore.

## Brand Commitments

- Identity is Marble / Checkmarble. This surface uses the shared Marble design
  system (`ui-design-system` components, `ui-icons`, and the shared Tailwind
  token vocabulary — e.g. `surface-card`, `grey-border`, `text-h1`, spacing
  `gap-md`) as its base and stays recognizably part of Marble.
- **Latitude:** as an internal operator tool it may diverge from the customer
  app where that serves operators — e.g. higher density, faster task paths, and
  admin-specific affordances — provided it builds on the shared system rather
  than inventing a parallel one.

## Evidence on Hand

- The working surfaces in code are the ground truth for behavior and data
  shapes.
- No marketing content, testimonials, customers, benchmarks, pricing, or
  licensing terms exist in this package — future work must not fabricate them.

## Product Principles

1. **Operator speed over polish theater.** These are internal power users doing
   repetitive, high-stakes provisioning; optimize for scannability, few clicks,
   and confident confirmation, not decoration.
2. **Show the whole artifact before committing.** Destructive or provisioning
   actions (import, seeding) get a complete, reviewable recap first — the
   operator should never guess what a click will create.
3. **Correctness is the product.** Roles, feature gates, and data-model shapes
   are enforced by real schemas; the UI must make the valid path obvious and the
   invalid path hard.
4. **One family with the customer app.** Reuse the shared design system so the
   backoffice reads as Marble, diverging only where operator ergonomics demand
   it.

## Accessibility & Inclusion

No product-specific accessibility standard was established beyond honoring the
shared design system's accessible primitives (keyboard-navigable menus,
dialogs, and form controls from `ui-design-system`).
