# Hanchu

A small, mobile-first web app for splitting expenses at home, on trips or in any other group. One person creates a group and shares its link. Everyone else opens it and taps their name. There are no accounts, and one person can be in as many groups as they like.

- Add an expense, split equally or by custom amounts, and see who owes whom
- Repeat monthly bills such as rent and internet. Due ones are added when someone next opens the group, so no scheduler is needed
- Settle up in as few payments as possible (Hanchu records payments; it doesn't move money)
- See monthly totals by category
- Optional: Claude fills in the form from a receipt photo or a sentence like "Internet $60, Ben paid"

Anyone with a group's link can view and edit that group. The list of groups is kept on each device.

The code and the database call every group a "home", because that is how Hanchu started. `homes.kind` says whether it is a home, a trip or something else.

## Run it locally

You need Node 22 or newer and a Postgres database.

```sh
npm install
cp .env.example .env.local        # then set DATABASE_URL
node --env-file=.env.local scripts/migrate.mjs
npm run dev
```

## Deploy on Vercel

1. Import this repository as a new Vercel project.
2. In the project's **Storage** tab, create a Neon Postgres database and connect it. This sets `DATABASE_URL`.
3. Optional: add `ANTHROPIC_API_KEY` under **Settings > Environment Variables** to turn on quick fill.
4. Redeploy. Each deploy creates any missing tables.

## iPhone and Android apps

`mobile/` packages these screens as store apps. [mobile/README.md](mobile/README.md) covers building and submitting them.

## Tests

`npm test` runs the splitting, rounding, balance, settle-up and quick-fill rules.

`npm run test:e2e` runs the whole app in three separate browsers. Start the app first with a throwaway database, then set `BASE_URL` (default `http://localhost:3000`) and, if Chrome isn't in the usual place, `CHROME_PATH`.

## How it's put together

| Where | What |
|---|---|
| `lib/money.ts` | All the money maths, in whole cents |
| `lib/store.ts` | Every database read and write |
| `lib/quickfill.ts` | The Claude request, and the checks on its answer |
| `components/`, `app/h/[token]/` | The screens |
| `lib/kinds.ts` | The wording and categories for homes, trips and other groups |
| `lib/platform.ts` | What differs between the website and the apps |
| `db/schema.sql` | The tables |
