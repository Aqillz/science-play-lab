# Science Play Lab

An independent, English-language primary Science practice site for Years 2, 4 and 6. It includes 33 units, 221 original questions, three interactive games and an untimed Year 6 Revision Challenge. Bahasa Melayu unit titles help teachers and parents find familiar topics.

Danial Aqil developed the project around his Science tutoring approach. Students mark questions they are unsure about, discuss the ideas using examples and try again.

## Use the site

Choose a year and a unit, then start the practice quiz. Use **I’m not sure** to flag a question at any time. Hints are optional. On submission, review the original answers, reveal explanations and retry flagged, incorrect or unanswered questions. The original score stays separate from retries.

- **Circuit Builder**, Year 2 Unit 7, explores complete circuits and conducting materials.
- **Shadow Lab**, Year 4 Unit 5, compares shadows while the torch and screen stay fixed.
- **Speed Track**, Year 6 Unit 7, compares journeys and calculates speed, distance and time.
- **Year 6 Revision Challenge** mixes questions from several units and reveals worked explanations after submission.

Completed scores are saved in the browser's local storage when available. The footer provides a confirmed reset. The site collects no names, accounts or contact details.

## Run locally

Python 3 and a modern browser are sufficient to serve the source. From the project directory,

```sh
python -m http.server 8000
```

Open http://localhost:8000/ . ES modules require HTTP, so opening `index.html` directly will not work.

For tests and the production build, use Node.js 22 or later. No package installation is required.

```sh
npm test
npm run build
npm run check:build
python -m http.server 8000 --directory dist
```

## Project structure

| Path | Purpose |
| --- | --- |
| `index.html`, `styles.css` | Static entry point and responsive styles |
| `src/app.js` | Navigation, rendering and interaction handling |
| `src/quiz.js` | First-attempt scoring, flags, retries and numeric answers |
| `src/games.js` | Circuit, shadow and speed models |
| `src/progress.js` | Safe local progress storage |
| `content/` | Unit data, question schema and revision selection |
| `tests/` | Automated data and behaviour tests |
| `scripts/` | Static build, asset checks and coverage generation |
| `CURRICULUM.md` | Topic-to-question mapping and verification notes |

## Deployment

GitHub Actions builds and publishes the site to GitHub Pages. See [Deployment](docs/DEPLOYMENT.md) for setup, verification and troubleshooting.

## Maintain the content

See the [Content guide](docs/CONTENT.md) for the question format, stable IDs and coverage report workflow.

## Scope

The unit map follows the supplied KSSR (Semakan 2017) outline. The curriculum notes record the sources checked and the limits of verification. Science Play Lab is an independent practice resource with no MOE endorsement or claim of exact assessment alignment.
