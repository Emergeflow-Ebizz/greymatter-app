# MedScribe Admin

Internal portal for MedScribe administrators. It is a separate app from the doctor-facing `medscribe-web` and talks to the same backend (`medscribe-backend`).

## Screens

- **Doctors** (`/users`): search by name, email, phone or clinic; filter by status and plan; paginated table with AI tokens used in the last 30 days.
- **Doctor detail** (`/users/:id`): profile, plan change, credit and image meters, deactivate or reactivate, and this doctor's AI usage by feature with their recent AI calls.
- **AI usage** (`/ai-usage`): totals for 7, 30 or 90 days; every AI-backed endpoint with where doctors trigger it, calls, input tokens, output tokens, images and cost; usage by model; top doctors by tokens; recent AI calls.

## Run it

```bash
npm install
cp .env.example .env.local   # then edit
npm run dev                  # http://localhost:3001
```

Set `VITE_ADMIN_MOCK=true` in `.env.local` to use generated data with no backend. Any email and password signs in. Mock mode only works in dev and is not included in production builds.

## What the backend needs

The portal expects these, documented in `src/api/index.js`. None of them exist in `medscribe-backend` yet:

1. **An admin role.** `GET /users/me` returns `role: "admin"` for admin accounts. The portal refuses to sign in anyone else.
2. **Admin endpoints**, rejected for non-admin tokens:
   - `GET /admin/users`
   - `GET /admin/users/{id}`
   - `PATCH /admin/users/{id}` with `is_active` and/or `plan_tier`
   - `GET /admin/ai-usage?days&user_id`
3. **AI call logging.** One row per request to the AI provider: feature, operation (provider method), model, input and output tokens, images, cost, latency and status. The content and image providers currently return no token counts, so each real provider adapter needs to report them.

AI features are keyed by `feature` on each usage record. The list with endpoints and screens lives in `src/lib/format.js` (`AI_FEATURES`). Add an entry there when the backend gains a new AI call site; until then it still shows up, under its raw key.
