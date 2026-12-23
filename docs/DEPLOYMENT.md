# Deployment guide

GitHub Pages hosts Science Play Lab at **[aqillz.github.io/science-play-lab](https://aqillz.github.io/science-play-lab/)**. The site is built from the repository and served as static files. It needs no server process, API key or environment variables.

## How publishing works

The [Deploy Science Play Lab workflow](../.github/workflows/pages.yml) runs when a commit reaches `main`. It uses Node.js 22 to run the tests, build `dist/` and verify the local module imports. It then uploads the Pages artifact and deploys it to the `github-pages` environment.

The workflow can also be started manually from the Actions tab. A newer deployment cancels an older in-progress run.

## Repository settings

For a fresh repository, open **Settings → Pages → Build and deployment** and select **GitHub Actions** as the source. The workflow has `contents: read`, `pages: write` and `id-token: write` permissions.

The app uses relative asset paths and hash-based routes. A link such as `#/unit/y2-u07` works under the repository’s Pages path without a server rewrite.

## Verify a release

1. Open the [workflow runs](https://github.com/Aqillz/science-play-lab/actions/workflows/pages.yml) and wait for the build and deploy jobs to succeed.
2. Open the live site. Choose a year and start a quiz.
3. Flag a question, submit the quiz and check the review. Open a featured game and test a prediction.

## Preview the production files locally

From the project directory, run

```sh
npm test
npm run build
npm run check:build
python -m http.server 8000 --directory dist
```

Open http://localhost:8000/ . To test a repository-style subpath, serve the parent directory and open the project’s `dist/` directory through that server.

## Troubleshooting

- **The workflow cannot find a Pages site.** Check that the Pages source is set to GitHub Actions, then rerun the workflow.
- **A JavaScript module returns 404.** Run `npm run check:build`, check the filename’s case and make sure imports use relative paths.
- **The deployment is waiting.** Check the `github-pages` environment for required reviewers or branch rules.
- **The live page looks unchanged.** Check the latest workflow run and its commit, then reload the page.

The [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) explains the publishing actions and permissions.
