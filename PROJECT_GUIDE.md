# Memora Project Guide

This guide is a working map of the repository for developers and coding agents. Read it with the root `AGENTS.md`, which contains mandatory Next.js documentation instructions. Source code and the installed framework docs remain authoritative when they differ from this summary.

## Product overview

Memora is a vocabulary-learning web app for students. Students learn words through lessons, practice, synonym/antonym questions, cloze questions, and scheduled active recall. Admins curate words, word lists, lessons, and cloze questions.

The app uses real user and curriculum data. Keep progress, unlocking, scheduling, and authentication rules in the existing server/API flow; do not replace them with UI-only state or sample values.

## Stack

- Next.js 16 App Router, React 19, TypeScript 5
- Tailwind CSS 4, imported and configured in `app/globals.css` (there is no project Tailwind config file)
- Prisma ORM 6 with MongoDB
- Firebase Authentication in the browser and Firebase Admin for server-side session verification
- TanStack React Query for client-side queries and mutations
- Geist fonts are loaded in `app/layout.tsx`; inspect `app/globals.css` before changing typography because the current `body` rule also specifies Arial.

## Important instructions for coding agents

- Follow `AGENTS.md`: this repository's Next.js version has breaking changes. Before changing Next.js APIs or conventions, read the relevant guide under `node_modules/next/dist/docs/` and heed its deprecation notices.
- Preserve existing API contracts, lesson progress state, access checks, and design tokens when changing UI.
- Keep credentials in ignored environment files. Never copy secret values into source, documentation, logs, or examples.
- The repository has no test script in `package.json`. Check the available scripts before assuming a test command exists.
- `components/dashbaord/` is spelled this way in the current repository; check imports before renaming it.

## Repository map

| Location | Purpose |
| --- | --- |
| `app/` | App Router pages, layouts, and API routes |
| `app/dashboard/` | Student dashboard, lesson list, lesson session, and active recall pages |
| `app/admin/dashboard/` | Admin curriculum and content management screens |
| `app/api/student/` | Authenticated student APIs |
| `app/api/admin/` | Authenticated admin APIs for vocabulary and curriculum management |
| `components/students/lessons/` | Lesson experience and its learning, practice, related-word, cloze, and results stages |
| `components/students/active-recall/` | Daily review session UI |
| `components/admin/` | Admin content creation and editing UI |
| `components/dashbaord/` | Shared dashboard navigation/sidebar (directory spelling is historical) |
| `lib/student/` | Student API clients, typed data, lesson state, scheduling, and Dhaka date helpers |
| `lib/admin/` | Admin API clients and types |
| `lib/auth.ts`, `lib/server-auth.ts` | API and server-page authentication/role helpers |
| `lib/firebase.ts`, `lib/firebase-admin.ts` | Firebase browser and server initialization |
| `lib/prisma.ts` | Shared Prisma client |
| `prisma/schema.prisma` | MongoDB data models and indexes |
| `public/` | Static assets and visual references |

## Pages and navigation

### Student

- `/auth` — sign-in flow.
- `/dashboard` — student overview.
- `/dashboard/lessons` — lesson/program list.
- `/dashboard/lessons/[lessonId]` — one lesson experience.
- `/dashboard/active-recall` — scheduled daily word review.
- `/dashboard/lessons/due-review` — lesson review words.

The student layout in `app/dashboard/layout.tsx` calls `requirePageRole("user")` before rendering `app/dashboard/dashboard-client-layout.tsx` and the shared sidebar.

### Admin

- `/admin/dashboard` — admin landing page.
- `/admin/dashboard/words` — vocabulary management.
- `/admin/dashboard/word-lists` and `/admin/dashboard/word-lists/create` — list management.
- `/admin/dashboard/lesson` and `/admin/dashboard/lesson/create` — lesson management.
- `/admin/dashboard/lessons` — lesson overview.
- `/admin/dashboard/clozes` — cloze management.

The admin layout combines `AdminClientLayout` with `AdminGuard`. API routes must still enforce admin role on the server; a client guard is not an authorization boundary.

## Authentication and API conventions

- The browser Firebase client is initialized in `lib/firebase.ts`.
- `POST /api/auth/session` exchanges a Firebase identity token for the HTTP-only `__session` cookie; `DELETE` clears it. `lib/auth.ts` verifies this cookie (or a Bearer token for external clients), finds the Prisma user by `firebaseUid`, then enforces the requested role through `requireApiRole`.
- Server-rendered protected pages use `requirePageRole` from `lib/server-auth.ts`. It verifies the session cookie and redirects unauthenticated or wrong-role users.
- Keep authorization in server handlers, validate request bodies, and return explicit HTTP status codes and JSON error messages.
- Student browser data helpers live in `lib/student/`; admin helpers live in `lib/admin/`. Reuse those patterns instead of duplicating fetch logic in a page.

## Data model

The main models in `prisma/schema.prisma` are:

- `User`: Firebase identity, role, lesson/word progress relations, and active-recall session relation.
- `Word`, `WordSense`, `WordExample`, `WordCloze`: vocabulary, meanings/translations, synonyms/antonyms/collocations, example sentences, and cloze content.
- `WordList`, `WordListItem`, `Lesson`: curriculum and lesson ordering.
- `UserLessonProgress`: per-user lesson status, score, saved `lessonState`, and timestamps.
- `UserWordProgress`, `UserAnswerAttempt`, `UserActiveRecallSession`: learning/review outcomes and session progress.
- `UserDailyLearningActivity`: per-user daily learning seconds, keyed by Dhaka calendar date; unique on `[userId, dateKey]`.

MongoDB IDs use Prisma `ObjectId` fields. Relations and indexes are declared in the schema. This project uses Prisma 6; for MongoDB schema changes use the repo's established `prisma db push` workflow, not SQL migration instructions. Confirm the intended database before syncing schema changes.

## Lesson and review flows

### Lesson stages

`components/students/lessons/lesson-experience.tsx` owns the lesson flow and saves resumable state through `lib/student/lesson-detail.ts` and the lesson APIs. Stage numbers are zero-based:

| Stored stage | UI stage |
| --- | --- |
| `0` | Learn vocabulary cards |
| `1` | Word practice / recall |
| `2` | Synonym and antonym questions |
| `3` | Cloze challenge |
| `4` | Results and completion |

Practice is batched: after a batch, a student can return to stage 0 for the next batch; related-word and cloze stages follow the full lesson. Persisted `lessonState` is JSON and includes stage-specific answers/indexes and version fields. Preserve or deliberately migrate those fields when changing the sequence or question behavior. Completion is handled server-side by `/api/student/lessons/[lessonId]/complete`.

Lesson access and sequential unlocking are enforced by the student lesson APIs and `lib/student/lesson-access.ts`. A completed preceding lesson unlocks the next lesson in its word list. Do not rely only on hidden/disabled buttons for this rule.

### Active recall

`components/students/active-recall/active-recall-page.tsx` handles the daily two-stage review: word cards, then cloze review. `/api/student/active-recall` loads and saves the session, while `/api/student/active-recall/review` validates and records answers/scheduling. Dates are based on `Asia/Dhaka`; use `lib/student/dhaka-date.ts` and `lib/student/cloze-scheduling.ts` rather than local browser dates for review-day logic.

### Dashboard and learning time

The student dashboard combines:

- Lesson/program progress from `/api/student/lessons`.
- Due and upcoming reviews from `/api/student/active-recall`.
- Recall, completion, streak, and daily activity statistics from `/api/student/dashboard`.
- Lesson-only active time from `/api/student/learning-time`.

`User.todayLearningMinutes` and `todayLearningDate` are a convenient current-day total; `UserDailyLearningActivity` is the canonical per-day record used for history and charts. The lesson experience batches active, visible time and skips hidden or idle periods. Keep this tracking tied to actual learning activity; do not show estimated study time as real data.

## Design system

Brand tokens live centrally in `app/globals.css` as CSS variables and Tailwind v4 `@theme inline` aliases. Reuse semantic classes in components; do not hardcode brand hex values in JSX or CSS modules.

| Token | Value | Common utilities |
| --- | --- | --- |
| Background | `#F0F4EC` | `bg-background` |
| Primary forest | `#1F5A43` | `bg-primary`, `text-primary` |
| Accent tangerine | `#FF8A3D` | `bg-accent`, `text-accent` |
| Foreground / ink | `#14261C` | `text-foreground` |
| Card | `#FFFFFF` | `bg-card` |
| Sage | `#E2EBDD` | `bg-sage` |
| Soft green | `#D4E2D0` | `bg-soft-green` |
| Soft orange | `#FCE8D6` | `bg-soft-orange` |
| Border | `#DCE5D8` | `border-border` |
| Muted | `#647568` | `text-muted` |
| Success | `#1F5A43` | `text-success` |
| Error | `#B94336` | `text-error` |

Prefer mobile-first Tailwind breakpoints, readable type, visible focus states, and thumb-sized controls. Keep mobile navigation consistent with the shared dashboard sidebar/layout behavior. Existing screenshots under `public/` are visual references, not implementation instructions or source of truth.

## Environment variables

Variable names referenced by the code (configure locally; never document actual values):

- `DATABASE_URL` — MongoDB connection string used by Prisma and the audio MongoDB helper.
- `FB_SERVICE_KEY` — base64-encoded Firebase service-account JSON for Firebase Admin.
- `NEXT_PUBLIC_FIREBASE_API_KEY`, `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN`, `NEXT_PUBLIC_FIREBASE_PROJECT_ID`, `NEXT_PUBLIC_FIREBASE_APP_ID` — browser Firebase config.

`.env*` and service-account JSON are ignored by Git. Do not print their contents. If adding an environment variable, update this list with its name and purpose only.

## Local development and checks

Install dependencies with `npm install`, then run `npm run dev`.

Available project scripts:

```text
npm run dev       Start the Next.js development server
npm run build     Create a production build
npm run start     Start the production server
npm run lint      Run ESLint
```

Useful direct checks:

```text
npx tsc --noEmit       TypeScript check
npx prisma validate    Validate the Prisma schema
npx prisma generate    Regenerate Prisma Client after schema edits
```

There is no test script currently defined in `package.json`. The installed Next.js docs are located at `node_modules/next/dist/docs/`; consult the relevant guide before changing framework APIs, as required by `AGENTS.md`.

## Keeping this guide useful

Update this guide when routes, core data flows, auth behavior, schema conventions, environment variable names, or design tokens change. Avoid copying full source files here; link future readers to the implementation paths listed above.
