# Development guide

Science Play Lab has two parts. The independent practice site uses plain HTML, CSS and JavaScript modules. The live service adds a Node HTTP server, WebSocket connections and a SQLite database.

## Run locally

Use Node.js 24 and npm.

~~~sh
npm ci
npm start
~~~

Open http://localhost:3000/. The live page is at http://localhost:3000/play/. The default database is data/lab.sqlite. Set DATA_PATH to use a different file.

For a static-only preview, run python -m http.server 8000. Hash routes and relative assets work on GitHub Pages.

## Where things live

| Path | Responsibility |
| --- | --- |
| src/ and content/ | Practice interface, quiz models, games and the Science question bank |
| multiplayer/ | Host, player, creator and homework screens |
| server/app.js | HTTP routes, WebSocket subscriptions, access checks and timers |
| server/game.js | Room state machine, scoring, powers, teams and redemption |
| server/store.js | SQLite schema, quiz storage and persisted room state |
| server/homework.js | Timed individual attempts and homework reports |
| server/creator.js | PDF extraction and optional OpenAI generation |
| server/reports.js | CSV and PDF exports |
| cloud/ | Cloudflare Worker, SQLite Durable Object and browser PDF import |
| tests/ | Model, HTTP, WebSocket, PDF and homework tests |
| scripts/ | Static build, checks and optional browser smoke test |

## Live state

A room moves through LOBBY, QUESTION_ACTIVE, LEADERBOARD and PODIUM. The host can start redemption after the final leaderboard. Server timers close questions and redemption. HTTP actions authenticate with a private host or player credential. WebSockets carry personalized state updates and reconnecting clients fetch the latest state.

The server retains question answers until the review phase. A player’s answer and deadline are validated on the server. Room snapshots and finalized responses are stored in SQLite. Custom quizzes are owned by a creator credential. Homework has its own attempt credential and deadline.

The service is intended for one Node process and one persistent database file. Live state and subscriptions are held in memory. Running multiple replicas requires shared state, distributed coordination and a database migration.

The Cloudflare deployment uses a SQLite-backed Durable Object for persistent state and hibernating WebSockets. It shares the game, quiz, homework and report models with the Node service. Its free-plan limits are described in the deployment guide.

Build and run the Cloudflare emulator with

~~~sh
npm run dev:cloud
~~~

Set CREATOR_ACCESS_KEY in an ignored .dev.vars file for local teacher registration. The deployment guide explains how to run the cloud smoke test.

## Tests

~~~sh
npm test
npm run build
npm run check:build
~~~

The tests cover the practice models, room permissions and timing, power-ups, WebSocket updates, creator isolation, PDF import and exports, homework and generated-draft validation.

An optional browser smoke test launches an isolated Chromium-based browser. It checks a full host and player game, quiz creation and homework.

~~~sh
node scripts/browser-smoke.js
~~~

Set BROWSER_PATH to the browser executable if it is not in one of the script’s usual locations. The test uses a temporary browser profile and an in-memory database.

## Manual checks

- Use a keyboard and a narrow viewport to join, answer and review a live game.
- Refresh a room during a question and confirm the same player and deadline return.
- Check that a late answer is rejected and that a player cannot advance the game.
- Try a team game, a power-up and redemption.
- Review a generated draft for accuracy before saving it.
- Download both report formats and check the question accuracy totals.

See the [deployment guide](DEPLOYMENT.md) for production configuration.
