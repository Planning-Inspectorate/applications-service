# Cypress E2E tests

This directory contains the maintained Cypress + Cucumber regression suite for the applications service.

## What these tests cover

The suite covers:

- the public guidance pages under "Have your say"
- the "Register to have your say" journey itself, including registration steps and completion pages
- project information and project navigation journeys
- relevant representations, section 51 advice, get updates and examination timetable journeys
- shared service shell behaviour such as locale switching and the beta-banner feedback link

Examples:

- `cypress/e2e/start-page.feature`
- `cypress/e2e/register-to-say-about-national-infra-project.feature`
- `cypress/e2e/say-about-national-infra-project.feature`
- `cypress/e2e/registration/**/*.feature`
- `cypress/e2e/projects/**/*.feature`
- `cypress/e2e/homepage/**/*.feature`
- `cypress/e2e/service-feedback/**/*.feature`

## Test data

These tests do **not** create fresh projects or cases for each run.

They rely on seeded application data that is already available in the local stack.

Source-data snapshots for the six E2E cases are in
`../packages/applications-service-api/prisma/e2e-fixtures`. They include case-linked
records from the legacy NI MySQL database. Generated dates
are marked with comments. Developer's application category from the legacy MySQL (NI) database is mapped to `developers_application`
document stage.

To seed the e2e cases run:

```shell
npm run db:seed:e2e
```

This command is destructive for those cases and must only be used with a local development
database. It runs separately from `db:seed` and aim to populate the database with cases against which the E2E tests were originally written.
Populated registration-close dates are randomized within the next calendar year on each run.
Generated e2e cases, representations and timetable IDs are randomized in the range
`100000000` to MSSQL's integer maximum of `2147483647` on each run.

## Prerequisites

- Node.js 22
- Docker

Install dependencies in both places:

```shell
npm ci
npm --prefix e2e-tests ci
```

If the API package does not yet have a local `.env`, you can create it from the checked-in development template with:

```shell
cp packages/applications-service-api/.env.development packages/applications-service-api/.env
```

## Local setup

From the repo root:

1. Create the required `.env` files described in the root `README.md`.
2. Generate Prisma client and prepare the local database:

```shell
docker compose up -d mssql
npm run db:generate
npm run db:migrate:dev
npm run db:seed
```

3. Start the local stack:

```shell
npm run dev
```

The web app should then be available at [http://localhost:9004](http://localhost:9004).

## Running the tests

The Cypress config lives in `e2e-tests/cypress.config.js` and defaults to `http://localhost:9004`.

### Open Cypress interactively

```shell
npm --prefix e2e-tests run test:open
```

### Run the default E2E suite headlessly

```shell
npm --prefix e2e-tests run test:e2e
```

This runs the full regression suite under `cypress/e2e/**/*.feature` and excludes `@wip` and `@ignore`.

### Run the PR smoke suite

```shell
npm --prefix e2e-tests run test:e2e:smoke
```

The smoke suite is a deliberately small `@smoketest` subset of the maintained `@testSuite` coverage.
It is intended for fast PR validation, so it should stay:

- read-only where possible
- high-signal for basic service health and navigation
- free from long multi-step registration journeys unless there is a strong reason to include one

The current smoke lane includes a small mix of:

- service shell coverage such as locale switching, cookies and feedback links
- project read-only journeys such as overview, project information, examination timetable and relevant representations
- a lightweight registration entry journey through the start page

### Run the scheduled regression suite

```shell
npm --prefix e2e-tests run test:e2e:regression
```

This is the larger maintained suite intended for scheduled runs and manual deeper checks.
In Azure, manual runs can choose `smoke`, `regression` or `both`.

### Run in headed mode with demo delay

```shell
npm --prefix e2e-tests run test:e2e:demo
```

### Run a subset by tag

Run from the `e2e-tests` directory:

```shell
npx cypress-tags run -b chrome --env TAGS="@registration and @myself"
```

Examples:

```shell
npx cypress-tags run -b chrome --env TAGS="@testSuite"
npx cypress-tags run -b chrome --env TAGS="@smoketest"
npx cypress-tags run -b chrome --env TAGS="@registration and @completion"
```

### Run a specific feature file

Run from the `e2e-tests` directory:

```shell
npx cypress-tags run -b chrome --spec "cypress/e2e/register-to-say-about-national-infra-project.feature"
```

### Run a directory of features

Run from the `e2e-tests` directory:

```shell
npx cypress-tags run -b chrome --spec "cypress/e2e/registration/myself/**/*.feature"
```

## Running against another environment

By default Cypress uses the `baseUrl` from `cypress.config.js`, currently `http://localhost:9004`.

You can override it with `CYPRESS_BASE_URL`, for example:

```shell
CYPRESS_BASE_URL=http://application-planning-decision.planninginspectorate.gov.uk npm --prefix e2e-tests run test:e2e
```

If the target environment uses HTTP Basic auth:

```shell
CYPRESS_BASE_URL=http://hello:world@applications-dev.planninginspectorate.gov.uk npm --prefix e2e-tests run test:e2e
```

## Reporting

After a run, you can post-process the generated cucumber JSON into an HTML report:

```shell
npm --prefix e2e-tests run test:e2e:postprocess
```

## CI split

The automated E2E lanes are split by purpose:

- Azure PR validation runs the small `@smoketest` suite as the required E2E check.
- Azure scheduled validation runs the broader regression suite in shards on weekdays.
- Azure CI separately runs the faster quality checks such as linting and unit/integration tests.

## Accessibility testing

Accessibility support is wired in through `cypress-axe`, but the automatic page checks are currently commented out in the suite.

If you want to experiment with enabling them, review:

- `cypress/support/accessibility.js`
- `cypress/support/common-methods/assertUserOnThePage.js`
