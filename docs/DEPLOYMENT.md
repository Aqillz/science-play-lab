# Deployment guide

The full application runs on [Cloudflare Workers](https://science-play-lab.aqillz.workers.dev/). The [GitHub Pages site](https://aqillz.github.io/science-play-lab/) also hosts the practice site and links to the live service.

The Cloudflare deployment uses static assets, a Worker and a SQLite-backed Durable Object. These features are available on the Workers Free plan within Cloudflare’s usage limits. No paid plan or OpenAI API is required.

## Cloudflare

The configuration lives in wrangler.jsonc. Use Node.js 24 and an authenticated Cloudflare account on the Free plan.

~~~sh
npm ci
npx wrangler login
npm run build:cloud
npx wrangler deploy
~~~

Set a long, random teacher access key on the Worker. This key is required to create a teacher workspace and host games.

~~~sh
npx wrangler secret put CREATOR_ACCESS_KEY
~~~

Enter the key at the prompt. Keep a private copy in a password manager. Never commit the key or put it in a URL. Teachers enter it when creating their own workspace, then keep their workspace key private.

The current deployment’s teacher key is saved locally in the ignored .cloudflare-teacher-key file. Restrict access to that file. If it is lost, set a new Worker secret and share the replacement privately with teachers. Existing creator workspaces still use their own keys.

The Worker uses the free workers.dev address. Cloudflare stores room state and results in the Durable Object’s SQLite storage. Games expire after 30 days. Quizzes and homework remain until an operator removes them. Review Cloudflare’s usage limits and your school’s retention requirements before wider use.

### Optional generation

The question generator is disabled by default. It requires an OpenAI API key, which may incur charges. Only enable it if you intend to use a separately billed API.

~~~sh
npx wrangler secret put OPENAI_API_KEY
~~~

An optional OPENAI_MODEL variable selects the model. The default is gpt-4o-mini. PDF text is extracted in the browser on the Cloudflare deployment. The file is not uploaded to the Worker.

### Verify a release

Open /healthz, /play/ and /api/config on the Worker’s HTTPS address. Create a teacher workspace, host a game and join from a second browser. Check a report and publish a homework link.

For a local Cloudflare test, use

~~~sh
npm run dev:cloud
~~~

The local emulator does not use a production account. Set CREATOR_ACCESS_KEY in an ignored .dev.vars file to enable teacher registration. The cloud smoke script accepts CLOUD_SMOKE_URL and CLOUD_SMOKE_KEY through the environment and creates test records.

Cloudflare’s [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Objects limits](https://developers.cloudflare.com/durable-objects/platform/limits/) describe the current free allowances. Requests can fail when a free limit is reached.

## GitHub Pages

The [Pages workflow](../.github/workflows/pages.yml) tests and publishes the static practice site on pushes to main. The public live link comes from live-url.txt. Set the repository Actions variable SCIENCE_LIVE_URL to override it at build time.

For a new repository, select **GitHub Actions** under **Settings → Pages → Build and deployment**. Check the [workflow runs](https://github.com/Aqillz/science-play-lab/actions/workflows/pages.yml) after a push.

## Local Node and Docker

The Node server remains available for local development or an independently managed server.

~~~sh
npm ci
npm test
npm start
~~~

Open http://localhost:3000/. The default database is data/lab.sqlite. Set DATA_PATH to use another persistent file. Set CREATOR_ACCESS_KEY before exposing a Node server publicly.

The Dockerfile builds the Node service. Use a persistent named volume for its SQLite database.

~~~sh
docker build -t science-play-lab .
docker run --rm -p 3000:3000 -v science-play-data:/var/data -e CREATOR_ACCESS_KEY=replace-with-a-long-random-secret science-play-lab
~~~

Run one Node instance per database. A public Node deployment also needs HTTPS and WebSocket forwarding. Back up SQLite using a SQLite-aware backup tool or stop the service before copying its database files.
