# Deployment guide

The repository supports two deployments. GitHub Pages publishes the independent practice site. The live classroom service needs a Node process, WebSocket support and persistent storage.

## GitHub Pages

The [Pages workflow](../.github/workflows/pages.yml) runs tests and builds dist/ on pushes to main. It publishes the static artifact to the github-pages environment.

For a new repository, select **GitHub Actions** under **Settings → Pages → Build and deployment**. Check the [workflow runs](https://github.com/Aqillz/science-play-lab/actions/workflows/pages.yml) after a push.

The practice site is available at [aqillz.github.io/science-play-lab](https://aqillz.github.io/science-play-lab/). Its hash routes work under the repository path.

After deploying the live service, add a repository Actions variable named SCIENCE_LIVE_URL with the full HTTPS URL of its /play/ page. The next Pages build adds the **Live quizzes** link. Leave the variable unset until the service is reachable.

## Run the server

Use Node.js 24 and a persistent writable directory.

~~~sh
npm ci
npm test
npm start
~~~

The server listens on PORT, or 3000 by default. HOST defaults to 0.0.0.0. Put it behind an HTTPS reverse proxy that forwards WebSocket upgrades. The health endpoint is /healthz.

| Variable | Purpose |
| --- | --- |
| PORT | HTTP port supplied by the host |
| HOST | Bind address, default 0.0.0.0 |
| DATA_PATH | SQLite file path, default data/lab.sqlite |
| PUBLIC_ORIGIN | Optional public origin, such as https://live.example.org, for origin checks |
| CREATOR_ACCESS_KEY | Shared access key required to create a workspace |
| OPENAI_API_KEY | Optional server-side key for draft generation |
| OPENAI_MODEL | Optional model name, default gpt-4o-mini |

Set CREATOR_ACCESS_KEY for any public deployment. Without it, anyone can register a creator workspace. AI generation is available only when both the creator access key and OpenAI API key are set. Keep secrets in the host’s environment settings.

## Render

The included render.yaml defines a Docker web service and a persistent disk mounted at /var/data. The service uses the disk for SQLite and generates a creator access key. Render may charge for the selected service plan and disk. Review the costs before creating the service.

1. In Render, create a Blueprint from this repository and review the proposed resources.
2. Deploy the Blueprint. Check the service logs and open its HTTPS address.
3. Find the generated CREATOR_ACCESS_KEY in the service environment and share it privately with teachers.
4. To enable generation, add OPENAI_API_KEY and optionally OPENAI_MODEL in the service environment.
5. Open /healthz, then /play/. Host a game and join from a second device.
6. Set the GitHub Actions variable SCIENCE_LIVE_URL to the public /play/ URL and rerun the Pages workflow if you want a link from the static site.

The [Render Blueprint reference](https://render.com/docs/blueprint-spec) explains the service fields. [Persistent disk guidance](https://render.com/docs/disks) covers mounting, backups and plan limitations.

## Docker

The Dockerfile builds a Node 24 image. Use a named volume to keep the database across container replacements.

~~~sh
docker build -t science-play-lab .
docker run --rm -p 3000:3000 -v science-play-data:/var/data -e CREATOR_ACCESS_KEY=replace-with-a-long-random-secret science-play-lab
~~~

Open http://localhost:3000/. For public use, configure HTTPS and WebSocket forwarding at the proxy. The container runs as the node user. A bind-mounted directory must be writable by that user.

## Operations

Run one instance with one persistent volume. SQLite uses write-ahead logging and live room coordination is local to the process. A second replica would have its own room state. For larger deployments, migrate persistence and live coordination to shared services before scaling.

Back up the database with a SQLite-aware backup tool or stop the service before copying the database and its associated files. Test restoring backups. The database contains student nicknames, answers and results, so restrict access and define a retention schedule.

If a room fails to connect, check that the proxy forwards /live WebSocket upgrades and that PUBLIC_ORIGIN matches the public HTTPS origin. If data disappears after a restart, check DATA_PATH and the persistent volume mount.
