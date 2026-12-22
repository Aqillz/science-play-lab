# Deployment

Science Play Lab is a static site. GitHub Pages serves the generated HTML, CSS and JavaScript from `dist/`. Relative asset URLs and hash-based navigation support the repository path.

## GitHub Pages

The workflow in `.github/workflows/pages.yml` runs on pushes to `main` and on manual dispatch. It tests the project, builds the static files, checks module imports, uploads the Pages artifact and deploys it to the `github-pages` environment.

In a new repository, open **Settings → Pages → Build and deployment → Source** and select **GitHub Actions**. Run **Deploy Science Play Lab** from the Actions tab if a push has already occurred. The workflow declares the Pages and ID token permissions it needs.

The expected URL is https://aqillz.github.io/science-play-lab/ . The deployment job reports the actual URL. Check the Actions run and open the site after it succeeds.

## Local production preview

```sh
npm test
npm run build
npm run check:build
python -m http.server 8000 --directory dist
```

Open http://localhost:8000/ . To check subpath hosting, serve the parent directory and open the project directory followed by `/dist/`. No server-side runtime is required.

## Troubleshooting

- **Pages deployment cannot find the site** — confirm that the Pages source is GitHub Actions and rerun the workflow.
- **A module returns 404** — run `npm run check:build`, check filename case and use relative imports.
- **A deployment is waiting** — check the `github-pages` environment for required reviewers or branch restrictions.
- **Old content appears** — verify the latest successful Actions run and refresh the browser.

Official reference: [GitHub Pages custom workflows](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages).
