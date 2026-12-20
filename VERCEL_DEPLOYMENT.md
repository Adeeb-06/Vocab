# Vercel Preview Deployment

Use this checklist to create a shareable deployment for phone and cross-device testing. Start with **Preview** so test activity is not treated as the production release.

## 1. Create or link the Vercel project

The repository root is the project root. Use Vercel's Next.js framework preset and keep the default build/output settings. The project has no `vercel.json` or linked `.vercel` project at present.

The installed Next.js version requires Node.js `>=20.9.0`; select a supported Node 22 runtime in Vercel. The local project build has been verified with Node 22.

The Vercel CLI is installed on the development machine. After authenticating with the intended Vercel account/team, run `vercel link` from the repository root and select or create the project. CLI authentication is currently absent on this machine, so it is not linked yet.

## 2. Add environment variables

Add these variables to the Vercel project's **Preview** environment (and later Production, if desired). Use the values from the intended Firebase and MongoDB projects; do not commit them or paste them into source code.

| Variable | Purpose |
| --- | --- |
| `DATABASE_URL` | Prisma MongoDB connection string |
| `FB_SERVICE_KEY` | Base64-encoded Firebase Admin service-account JSON |
| `NEXT_PUBLIC_FIREBASE_API_KEY` | Firebase browser configuration |
| `NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN` | Firebase browser configuration |
| `NEXT_PUBLIC_FIREBASE_PROJECT_ID` | Firebase browser configuration |
| `NEXT_PUBLIC_FIREBASE_APP_ID` | Firebase browser configuration |

The four `NEXT_PUBLIC_` values are embedded into browser code at build time. Set them before deploying and redeploy after changing them. Keep `DATABASE_URL` and `FB_SERVICE_KEY` server-only. Do not use production credentials for Preview unless you intend preview users to access the production database and Firebase tenant.

## 3. Configure Firebase and MongoDB access

- In Firebase Authentication settings, add the deployed Vercel hostname (for example, the assigned `*.vercel.app` hostname) to the authorized domains. Also add any custom testing domain used later.
- Confirm the selected Firebase project has the sign-in providers enabled that the app uses.
- Confirm MongoDB Atlas network access permits the Vercel Function's outbound connections. Vercel uses dynamic egress addresses by default and does not publish a fixed allowlist; if the database requires strict IP filtering, configure an appropriate Vercel static egress option or another supported private network path. Keep database authentication enabled.
- Keep the Vercel Function region reasonably close to the MongoDB cluster to reduce request latency. The app's review scheduling uses the Dhaka calendar, independent of server region.

## 4. Deploy and verify Preview

After linking and setting Preview variables, use `vercel deploy` for a Preview deployment. If the project is new, check the Vercel CLI prompt and deployment target carefully: the first deployment of a new project may be treated as Production. Alternatively, connect the Git repository in Vercel and push a non-production branch to create a Preview deployment.

Verify the generated URL on a phone and a second device:

- Sign in and sign out; verify both Firebase state and the HTTP-only session cookie are cleared.
- Open the student dashboard, lesson list, and active recall.
- Start a lesson, advance through stages, refresh, and confirm progress resumes.
- Confirm completed/current/upcoming lesson access behaves as expected.
- Confirm today’s learning time increments after active lesson use.
- Check review scheduling, audio playback, and admin pages with the appropriate account.
- Check browser console and Vercel Function logs for runtime or database errors.

## Readiness snapshot

- `npm run build`: passed locally with the production build.
- `npx tsc --noEmit`: passed.
- `npm run lint`: passed with existing warnings and no errors.
- Prisma schema validation and database sync for daily learning activity were completed earlier; the database connection must also work from Vercel's network.
- A Vercel project link and CLI credentials are not present locally yet.
