# Hotel Bill Studio

Premium, personalized hotel billing built on a Turborepo with a shared UI, core
domain data, and Firebase utilities.

## Apps

- `apps/client` — Guest-facing billing experience
- `apps/admin` — Admin console for policies, IEP workflows, and reporting

## Shared Packages

- `@repo/ui` — Glassmorphic UI primitives
- `@repo/core` — Shared content, labels, and domain types
- `@repo/firebase` — Firebase client/admin initialization
- `@repo/tailwind-config` — Shared Tailwind design tokens

## Getting started

```sh
npm run dev
```

By default:

- Client app: http://localhost:3000
- Admin app: http://localhost:3001

## Environment

Copy `.env.example` to `.env.local` in each app (or at the repo root if you
prefer) and fill in Firebase values plus `ADMIN_ACCESS_PIN`, `POS_ACCESS_PIN`,
and `SESSION_SECRET`. Never commit real credentials.

Deploy `firestore.rules` (`firebase deploy --only firestore:rules`) so direct
client-SDK Firestore access is denied and all traffic goes through the
authenticated Next.js server actions and API routes.
