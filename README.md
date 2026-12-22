# PMT Arcade

Bangladeshi card and board games to play online with friends, plus 26 free arcade games.
Web and Android, in Bangla and English.

**Play:** <https://pmtarcade.com> · **Android app:** <https://pmtarcade.com/download/>

<img src="marketing/new-games/cricket-smash-play.jpg" alt="Cricket Smash gameplay" width="180">
<img src="marketing/new-games/sudoku-play.jpg" alt="Sudoku gameplay" width="180">
<img src="marketing/new-games/penalty-kick-play.jpg" alt="Penalty Kick gameplay" width="180">
<img src="marketing/new-games/solitaire-play.jpg" alt="Solitaire gameplay" width="180">

## Games

| Game | Players |
|---|---|
| Ludo | 2–4 |
| Call Bridge | 4 |
| Twenty-Nine (29) | 4 |
| Hazari (হাজারী) | 4 |
| Carrom | 2 |
| Chess | 2 |
| Aviator | crash game, played against the house |

The card games use Bangladeshi house rules. All rules are in [docs/GAMES.md](docs/GAMES.md).

**Free arcade games:** Neon Rush, Fruit Rush, Slide Puzzle, Sudoku, Solitaire, Cricket Smash, Penalty Kick,
Word Guess, Snake Arena, Bubble Pop, Merge 2048 and 15 more. Visitors can look around without an account.

## Features

- **Private rooms:** invite people you played with recently, or share a link. Rooms have voice chat.
- **Bots** can fill empty seats, using only the information a player would see.
- **Weekly tournament:** one featured free game per week, with a leaderboard.
- **Android app:** notifications with sound, Google sign-in with the phone's account picker, and invite links that open in the app.
- **Admin panel:** players, matches, disputes, finance, risk flags and an audit log, with role-based permissions.

### About PMT

PMT is the token used inside the games. Balances live in a double-entry ledger in the app's own database,
and match stakes are held in escrow until the server settles the result. Players can also link a wallet to
withdraw to, or deposit from, BNB Smart Chain. An admin approves every withdrawal. See
[docs/WALLET_LEDGER.md](docs/WALLET_LEDGER.md).

## How it is built

| Layer | Technology |
|---|---|
| Web app | React 19, TypeScript, Vite, Tailwind CSS v4, React Router |
| API | Cloudflare Workers, Hono, TypeScript, Zod |
| Database | Cloudflare D1 (SQLite) |
| Realtime | Durable Objects and WebSockets; WebRTC for voice |
| Sign-in | Firebase Authentication (Google, or email and password), verified on the server |
| Android | Capacitor 8, Firebase Cloud Messaging |

One Worker serves both the API and the web app. The server decides dice, cards, moves and results; the
browser only shows them.

```
├─ apps/api/         Cloudflare Worker: REST API, Durable Objects, scheduled jobs
├─ apps/web/         player app, admin panel, and the free games (public/games/)
├─ packages/games/   server-side rules, one folder per game
├─ packages/shared/  types, validation, token math, API contracts
├─ migrations/       D1 database schema
├─ android/          native Android app (Capacitor)
├─ android-twa/      the previous Android app, kept for reference
├─ scripts/          sample data, Super Admin setup, health check
├─ tests/            unit and integration tests (Vitest)
└─ docs/             detailed guides
```

## Run it on your computer

You need **Node.js 22.13 or newer** and Git. No Cloudflare or Firebase account is needed for local play.

**1. Get the code**

```bash
git clone https://github.com/bdmunnaua/PMT-ARCADE.git
cd PMT-ARCADE
npm install
```

**2. Create the two settings files**

```bash
cp .env.example .env
cp apps/api/.dev.vars.example apps/api/.dev.vars
```

- In `.env`, set `VITE_DEV_AUTH=true`.
- In `apps/api/.dev.vars`, set `DEV_AUTH=true`, and replace both secrets with random values from this command (run it twice):

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

With these settings each browser tab can act as a different test player. They are ignored in production.

**3. Create the local database and start**

```bash
npm run db:migrate:local
npm run db:seed:local
npm run dev
```

The seed step is optional and adds sample players. Open <http://localhost:5173>. The API runs on
<http://localhost:8787/api/health>.

**Use real sign-in instead:** create a Firebase project, turn on Google and email sign-in, and put its web
app values in `.env`. Put the same project ID in `vars` in `apps/api/wrangler.jsonc`.

**Become Super Admin:** sign in once, then run:

```bash
npm run admin:create -- --email you@example.com
```

## Checks

```bash
npm run check
```

This runs lint, type checks, all tests and the web build. GitHub runs the same checks on every pull request
and on every push to `main`.

## Deploy

GitHub never deploys. The owner runs these by hand, migrations first:

```bash
npm run db:migrate:remote
npm run deploy
```

Settings are in `apps/api/wrangler.jsonc`. Secrets are set with `npx wrangler secret put <NAME> --env production`
from `apps/api`, and never go in this repository:

| Secret | Needed for |
|---|---|
| `REALTIME_TICKET_SECRET` | live updates |
| `INTERNAL_API_SECRET` | internal API |
| `FCM_SERVICE_ACCOUNT` | Android notifications |
| `TURN_KEY_ID`, `TURN_KEY_API_TOKEN` | voice chat relay |
| `PAYOUT_PRIVATE_KEY` | sending BNB Smart Chain withdrawals |

Full steps: [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) and [docs/GO_LIVE.md](docs/GO_LIVE.md).
To build the Android app, see [android/README.md](android/README.md).

## Common problems

| Problem | Fix |
|---|---|
| "External setup required" | `.env` is missing or incomplete. Restart `npm run dev` after editing it. |
| "Your session is invalid" on every call | The Firebase project ID in `apps/api/wrangler.jsonc` differs from the one in `.env`. |
| `no such table` | Run `npm run db:migrate:local`. |
| Every Aviator bet is refused | The house bankroll is empty. Fund it in Admin → Finance → House bankroll. |
| Admin panel asks you to verify your email | Production requires a verified email for admins. |

## Translations

Text is written in English inside `t('…')`. The Bangla is in `apps/web/src/lib/i18n-bn.ts`, and for the free
games in `apps/web/public/games/sdk/sdk.js`. A missing translation shows the English text.

## Documentation

- **Games:** [rules](docs/GAMES.md) · [adding a game](docs/ADDING_A_GAME.md) · [game integration](docs/GAME_INTEGRATION.md)
- **System:** [architecture](docs/ARCHITECTURE.md) · [API](docs/API.md) · [database](docs/DATABASE.md) · [wallet and ledger](docs/WALLET_LEDGER.md) · [payment requests](docs/PAYMENT_REQUEST_FLOW.md)
- **Running it:** [admin panel](docs/ADMIN_PANEL.md) · [deployment](docs/DEPLOYMENT.md) · [testing](docs/TESTING.md) · [recovery](docs/RECOVERY.md) · [security](docs/SECURITY.md)

## Report a security problem

Please email <team@pmtarcade.com> before sharing it publicly, and give us time to fix it.
