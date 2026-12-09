# Behaviour tests

The Gherkin scenarios in `features/workspace.feature` run through Cucumber.js and headless Chromium. They start Vite and the real FastAPI scan service on ports 4180 and 4181, then shut down their child processes after the run. Keep both ports free.

## Setup

Use Node.js 22 or newer and Python 3.11 or newer. From the repository root, install the Python dependencies into your chosen environment.

```sh
python -m pip install -r backend/requirements.txt
cd frontend
npm ci
npx playwright install chromium
npm test
```

The runner uses the repository's `.venv` Python when present, then falls back to `python`. Set `TEST_PYTHON` to use a different interpreter. On Linux, `npx playwright install --with-deps chromium` also installs the browser's system dependencies.

## Commands and reports

`npm test` runs the search unit tests followed by all scenarios. `npm run test:unit` runs the pure search and date-coverage tests. `npm run test:dry-run` checks step registration without launching the application. To run an individual scenario, use `npm test -- --name "Save a note"`. Set `HEADED=1` to watch the browser.

Run `python -m unittest discover -s backend/tests` from the repository root to check redirected folders, container file access and combined-note provenance, saving and concurrency.

Reports are written to `test-results/cucumber.html` and `test-results/cucumber.json`. Failed scenarios include a screenshot, browser errors and fixture server logs. Reports are ignored by Git.

## Coverage and limits

The suite exercises actual browser requests, CORS, FastAPI validation, background jobs, DOCX extraction, the streaming Ollama client, content hashes, exclusions, recency, cancellation, cleanup, review, exports, collision handling and save errors. Regression scenarios cover inaccessible document locations, settings-only files, invented source evidence, fabricated event titles, and unsupported attendees and locations. Each scenario gets a fresh browser context and generated source files. The fixture server resets its content history between scenarios, while multi-scan scenarios retain history within the scenario.

`fixture_backend.py` redirects discovery to a temporary workspace and supplies a deterministic connector inventory. It hosts a local Ollama protocol simulator for successful, empty, slow and failed inference responses. Personal document folders and native note applications are never queried by this test host.

These tests do not establish the accuracy of an installed language model or access permissions for native Word, Sticky Notes and Apple Notes sources. Test those against the production backend on each supported host separately.

The fixture routes exist only in the test server module. The production application does not import that module or expose those routes.
