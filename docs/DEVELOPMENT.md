# Development guide

Science Play Lab runs entirely in the browser. The source is plain HTML, CSS and JavaScript modules. There is no backend, account service or runtime dependency to configure.

## How the pieces fit together

| File or directory | Responsibility |
| --- | --- |
| `index.html` | Loads the stylesheet and application module |
| `styles.css` | Responsive layouts, focus states and component styles |
| `src/app.js` | Hash navigation, page rendering, dialogs and event handling |
| `src/quiz.js` | Answer checking, first-attempt results and retry state |
| `src/games.js` | Game views and the circuit, shadow and speed models |
| `src/progress.js` | Reading, writing and clearing local progress |
| `src/art.js` | Interface icons and the circuit diagram |
| `content/` | Unit data, question schema and revision selection |
| `tests/` | Tests run with Node’s built-in test runner |
| `scripts/` | Static build, asset validation and coverage generation |

A URL such as `#/unit/y2-u07` opens a unit. Hash routes keep navigation working on GitHub Pages without server-side redirects. The app imports the question banks and passes questions to the quiz model. Rendering and event handling stay in `src/app.js`.

The quiz model records the first answer when it is checked or when the quiz is submitted. Review retries are tracked separately. Only completed result summaries are saved to local storage.

## Make and test a change

Use Node.js 22 or later for the test and build commands. A Python 3 HTTP server is sufficient for a local preview.

```sh
python -m http.server 8000
```

Open http://localhost:8000/ while editing the source. Reload the page to see changes.

```sh
npm test
npm run coverage
npm run build
npm run check:build
```

The tests cover data validation, first-attempt scoring, review flags, numeric answers, game models and unavailable storage. The build copies the static files into `dist/`. The build check follows local module imports and checks that the files exist.

## Check the browser

Automated tests cover the models and files. Before publishing a change to the interface, also check the following in a browser.

- Open each year and a unit. Start a quiz, show a hint, flag an answer and submit.
- Confirm a correct flagged answer appears once in review. Retry an answer and check that the original score stays the same.
- Test a complete circuit and an open gap, move the object in Shadow Lab, and enter a decimal answer in Speed Track.
- Submit the Year 6 Revision Challenge and check the unit breakdown and explanations.
- Use the keyboard and a narrow viewport. Check focus, readable text and the progress reset confirmation.

For publication details, see the [deployment guide](DEPLOYMENT.md).
