# Contributing

Changes to questions, explanations and accessibility are welcome. Please keep the supplied year and unit order intact and explain the reason for a change in the pull request.

## Before you start

Read the [content guide](docs/CONTENT.md) for question formatting and stable IDs. For interface or game changes, read the [development guide](docs/DEVELOPMENT.md).

## Before opening a pull request

1. Make the change on a branch and keep it focused.
2. Run `npm test`. If content changed, run `npm run coverage` and review the changes to `CURRICULUM.md`.
3. Run `npm run build` and `npm run check:build`.
4. Preview the relevant unit or game in a browser. Include the steps you used in the pull request.

When suggesting a curriculum correction, include the source and the unit it relates to. Keep questions and illustrations original and suitable for primary students.

## After review

Merging into `main` starts the GitHub Pages workflow. Check the [Actions tab](https://github.com/Aqillz/science-play-lab/actions/workflows/pages.yml) for the result and open the [live site](https://aqillz.github.io/science-play-lab/) to confirm the change.
