# Science Play Lab

Science Play Lab offers English-language primary Science practice for Years 2, 4 and 6. Students can work through units independently or join a teacher-led live quiz. Bahasa Melayu unit titles help families and teachers find familiar topics.

The project grew out of Danial Aqil’s Science tutoring. Students marked questions they were unsure about, discussed the ideas and tried again. The practice review follows that routine.

## Open the project

- [Open the full Science Play Lab](https://science-play-lab.aqillz.workers.dev/) on Cloudflare Workers.
- [Science Play Lab on GitHub Pages](https://aqillz.github.io/science-play-lab/) hosts the independent practice site and links to the live service.

GitHub Pages serves static files. Live games, creator workspaces and homework require the server described below.

## What’s included

| Year | Units | Practice questions | Featured game |
| --- | ---: | ---: | --- |
| Year 2 | 10 | 58 | Circuit Builder |
| Year 4 | 10 | 71 | Shadow Lab |
| Year 6 | 13 | 92 | Speed Track |
| **Total** | **33** | **221** | **3 games** |

The Year 6 Revision Challenge draws 14 questions from the Year 6 bank. Practice questions include hints and explanations.

The live service adds PIN-based rooms, synchronized questions, server-side scoring, leaderboards, a podium and downloadable reports. Teachers can host individual or team games, create quizzes, publish homework and optionally generate a draft with the OpenAI API. Players can earn powers, send reactions and retry a missed question during redemption.

## Run the full project

Install Node.js 24 and npm, then run these commands from the repository directory.

~~~sh
npm ci
npm start
~~~

Open http://localhost:3000/ and select **Live quizzes**. For a quick classroom test, open the live page in two separate browser tabs. Host in one tab and join with the PIN in the other.

The local Node server stores its SQLite database in data/lab.sqlite by default. The public Cloudflare service uses SQLite-backed Durable Objects. Set CREATOR_ACCESS_KEY to enable teacher workspaces. AI generation also requires OPENAI_API_KEY and may incur API charges. The [live quiz guide](docs/LIVE-QUIZZES.md) explains creator keys, gameplay and privacy.

## Run the static practice site

For a static preview, use Python 3.

~~~sh
python -m http.server 8000
~~~

Open http://localhost:8000/. The static preview has no live server. To build and check the Pages artifact, run

~~~sh
npm ci
npm test
npm run build
npm run check:build
python -m http.server 8000 --directory dist
~~~

## Project guide

| Guide | Contents |
| --- | --- |
| [Student and teacher guide](docs/USING-THE-SITE.md) | Independent practice, games and review |
| [Live quiz guide](docs/LIVE-QUIZZES.md) | Hosting, joining, creator tools, homework and reports |
| [Curriculum coverage](CURRICULUM.md) | Unit order, topics and verification notes |
| [Content guide](docs/CONTENT.md) | Editing the practice question bank |
| [Development guide](docs/DEVELOPMENT.md) | Architecture, tests and browser checks |
| [Deployment guide](docs/DEPLOYMENT.md) | GitHub Pages, server hosting and configuration |
| [Contributing](CONTRIBUTING.md) | Checklist for changes |

## Curriculum scope

The unit map follows the supplied KSSR (Semakan 2017) outline. Questions and activities were written for this project. Science Play Lab is an independent resource with no MOE endorsement. The [coverage notes](CURRICULUM.md#verification-notes) describe what has been checked and what needs confirmation.
