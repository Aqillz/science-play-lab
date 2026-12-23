# Science Play Lab

Science Play Lab is a browser-based practice resource for primary Science students in Years 2, 4 and 6. It uses English for questions and explanations, with Bahasa Melayu unit titles to help teachers and parents find familiar topics.

The project grew out of Danial Aqil’s Science tutoring. Students were encouraged to mark questions they were unsure about, discuss the ideas with an example and try again. The same routine is at the centre of the site.

**[Open Science Play Lab](https://aqillz.github.io/science-play-lab/)** · [Deployment workflow](https://github.com/Aqillz/science-play-lab/actions/workflows/pages.yml)

## What’s included

| Year | Units | Practice questions | Featured game |
| --- | ---: | ---: | --- |
| Year 2 | 10 | 58 | Circuit Builder |
| Year 4 | 10 | 71 | Shadow Lab |
| Year 6 | 13 | 92 | Speed Track |
| **Total** | **33** | **221** | **3 games** |

The Year 6 Revision Challenge draws 14 questions from the Year 6 bank. Each question includes a hint and an explanation. The challenge is untimed and shows worked explanations after submission.

## Using the site

1. Choose a year, then a unit. The unit page introduces the learning goal and subtopics.
2. Start the practice quiz. Use **I’m not sure** whenever a question needs another look. You can show a hint before checking an answer.
3. Finish the quiz to see the first-attempt result and a review list. A correct answer that was flagged still appears in the list.
4. Open the hint or explanation for a review question, then retry it. Retry feedback leaves the original result unchanged.

Completed results are saved in the browser’s local storage when it is available. In-progress answers and game sessions last only until the page is reloaded. The footer includes a confirmed reset for saved progress and current sessions. The site has no accounts or forms for names or contact details.

## Run locally

For a quick preview, use Python 3 and a modern browser. From the project directory, run

```sh
python -m http.server 8000
```

Open http://localhost:8000/ . The app uses JavaScript modules, so serve it over HTTP.

To run the tests and build the same files that GitHub Pages publishes, use Node.js 22 or later. The project has no package dependencies.

```sh
npm test
npm run build
npm run check:build
python -m http.server 8000 --directory dist
```

The last command serves the production build at http://localhost:8000/ .

## Project guide

| Guide | What you’ll find |
| --- | --- |
| [Student and teacher guide](docs/USING-THE-SITE.md) | How to use quizzes, games and the review step in a lesson |
| [Curriculum coverage](CURRICULUM.md) | Unit order, subtopics, question IDs and verification notes |
| [Content guide](docs/CONTENT.md) | How to edit questions and keep their IDs stable |
| [Development guide](docs/DEVELOPMENT.md) | How the app is organised and how to test changes |
| [Deployment guide](docs/DEPLOYMENT.md) | How GitHub Pages is built, published and checked |
| [Contributing](CONTRIBUTING.md) | A checklist for proposing and reviewing changes |

## Curriculum scope

The unit map follows the supplied KSSR (Semakan 2017) outline. The questions and activities were written for this project. Science Play Lab is an independent practice resource and has no MOE endorsement or claim of exact assessment alignment. The [coverage notes](CURRICULUM.md#verification-notes) explain what has been checked and what still needs confirmation.
