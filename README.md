<div align="center">
  <img src="assets/divergents-mark.svg" alt="Divergents Explorer project mark" width="96" height="96">
  <h1>Divergents Explorer</h1>
  <p><strong>Find a direction. Compare your options. Take the next step.</strong></p>
  <p>Colleges, universities and a clearer next step — for students in Kazakhstan.</p>
</div>

[![Validate and build](https://github.com/abdurrr2011/divergents-explorer/actions/workflows/check.yml/badge.svg)](https://github.com/abdurrr2011/divergents-explorer/actions/workflows/check.yml)

English · [Русский](docs/README.ru.md) · [Қазақша](docs/README.kk.md)

A multilingual college and university explorer for students in Kazakhstan, developed for private review by Divergents Leadership School.

[Open explorer](https://divergents-university-college-explorer.surecarrot2.chatgpt.site) · [Project handbook](docs/PROJECT-HANDBOOK.md) · [Maintenance guide](docs/MAINTENANCE.md) · [Roadmap](docs/ROADMAP.md) · [Changelog](CHANGELOG.md) · [Project status](PROJECT_STATUS.md) · [Troubleshooting](TROUBLESHOOTING.md)

## What students can do

- Open [Global University Fit Finder](https://dls-earlybird.vercel.app/#fit) for a five-step questionnaire. Results show up to nine institutions. If fewer than six match, a separate section can show the same subject in another region or a related subject. Teaching language, entry stage and admissions pathway still apply. Answers are saved in the current browser. Budget cards use a dated exchange-rate snapshot and allow a custom amount.
- Choose **Plan for this programme** on a Fit Finder result, or open **My Admission Plan** to start with Fit Finder. The planner carries over the selected route, current grade and any budget or funding preference. Confirm the intake and choose a preparation focus such as projects, olympiads or school clubs. The timeline gives examples for the programme's subject and flags a portfolio when the admissions route lists one. Plans stay in the current browser. The calendar download includes upcoming confirmed dates for the selected route and intake as all-day events.
- Use the sun or moon button to switch between light and dark themes. The site follows the device setting until you make a choice and remembers the choice in this browser.

- Choose your current school grade (7–11) for a suggested next step. Browse college entry after Grade 9 and college or university entry after Grade 11 independently.
- Use two main filters — Country (region, then country) and Study Subjects — and search by recognisable specialities such as Computer Science, Software Engineering and Data Science in English, Russian and Kazakh.
- Save options locally and compare up to three admissions routes.
- Check tuition in its native currency, scholarship coverage, exams and sourced deadlines.
- Explore real campus photography with recorded credits and provenance.

## Accounts and admin panel

The code includes optional account sync and an admin panel. Account mode is disabled in the public build. A browser-only demo mode is available for local testing; see [docs/ACCOUNTS.md](docs/ACCOUNTS.md) to connect Supabase.

## Current coverage

| Catalogue | Records |
| --- | ---: |
| Institutions | 79 |
| Programmes and major options | 163 |
| Admissions routes | 169 |
| Official source records | 334 |
| Campus photo records | 73 of 79 (3.80 MB total, including labelled context images; 6 new colleges show a neutral placeholder) |
| Interface languages | 3 |

The subject menu has 42 specific specialities inside 12 broader groups. Each specific topic links to actual researched programmes. These are browsing choices, not additional degree records. The Country control opens the region menu, then the countries inside the selected region; Kazakhstan also has a shortcut. Internal classification supports 120 subject categories and navigation includes 249 countries and territories. Data Science has 12 degree/major options at 11 institutions. All 12 broad interests have real examples. Batch 2 added transport (pilot), teaching (physics), veterinary, tourism, sport and petroleum routes, plus an “If you are under 18” note on international routes. Batch 3 added music, sports coaching, psychology, cyber security and architecture, plus Central Asia (Kyrgyzstan, Uzbekistan), Estonia, Poland and the UAE. The Kazakhstan data update expanded after-grade-9 college coverage from 6 to 22 routes across Almaty, Astana, Shymkent, Karaganda and Oskemen and verified 2026–2027 domestic fees from official price lists (45 of 62 Kazakhstan routes now have a verified numeric fee). Search suggests matching institutions while you type. Coverage is still sparse in languages, services, Africa and Latin America. See the [latest research notes](docs/EXPANSION-MORE.md) and [expansion priorities](docs/ROADMAP.md).

Source cycles stay independent of the student's planned entry year. Unknown eligibility, costs and tests remain explicit. A sourced listing does not guarantee admission, diploma recognition or funding.

## Source previews

[GitHub Releases](https://github.com/abdurrr2011/divergents-explorer/releases) provides labelled source-preview snapshots. Download a source archive or clone the repository, then follow the local setup below. These are source releases, not desktop installers or a public school launch. Read [project status](PROJECT_STATUS.md) and [licensing](LICENSE.md) before distribution or deployment.

## Run locally

Requires Node.js 22+ and Python 3.

```sh
npm ci
npm run check
npm start
```

Open http://localhost:4173. The application is static; student preferences, bookmarks and comparison choices stay in the current browser. No student account, marks or contact details are collected.

## Project structure

```text
data/             Institutions, programmes, routes, awards, deadlines and sources
src/              UI, filters, translations, plain names and photo provenance
public/media/     Local campus photographs
tests/            Logic and DOM journey checks
scripts/          Build, catalogue validation and source-link checks
docs/             Schema, evidence, coverage, handoff and maintenance
.openai/          Existing Sites hosting identity
```

## Architecture

```mermaid
flowchart LR
  Evidence[Official sources] --> Review[Editorial review]
  Review --> Data[Versioned catalogue]
  Data --> Build[Static build]
  Media[Local photos and credits] --> Build
  Build --> App[Browser application]
  App --> Local[Local preferences and bookmarks]
```

See [architecture](docs/ARCHITECTURE.md) and [Git workflow](docs/GIT-WORKFLOW.md) for implementation and contribution details.

## Deploy on Vercel

In [Vercel → New Project](https://vercel.com/new), connect GitHub and import [abdurrr2011/divergents-explorer](https://github.com/abdurrr2011/divergents-explorer). Keep the repository root and select `main` as the production branch. The repository's `vercel.json` configures a static build using `npm ci`, `npm run build`, and the `dist/` output. Use Node.js 22 or newer. The catalogue needs no environment variables.

After the first deployment, copy the assigned Vercel URL from the project overview. The project's footer links back to the GitHub repository. The current public build has school accounts disabled.

## Quality and maintenance

`npm run check` validates catalogue and photographs, runs 107 automated checks and builds `dist/`. `npm run links` produces a separate source-link report; `npm run coverage` reports programmes and institutions by subject and region. [GitHub Actions](https://github.com/abdurrr2011/divergents-explorer/actions/workflows/check.yml) repeats these checks for pull requests and pushes to main; its run page records the current result.

Automated headless browser QA (390, 768 and 1440 px; light and dark themes; `en`, `ru`, `kk`) passed across all views with zero console or network errors; school-side review remains open before rollout. Editorial questions remain in the validation reports. New data must identify the official source, applicable intake, applicant category and date checked. Read [CONTRIBUTING.md](CONTRIBUTING.md) before editing.

## Privacy, access and media

The catalogue and source repository are public. Account features are disabled for the public release. Credentials, student records and local work files must never be committed.

Photograph and taxonomy licences are recorded separately. Reuse terms for three source photographs covering four institution records need confirmation before wider distribution. See [photo credits](docs/PHOTO-CREDITS.md) and [licensing](LICENSE.md).

For repository-level About fields and optional controls, see [repository setup](docs/REPOSITORY-SETUP.md).

## Maintainer

Maintained by [Abdurakhman Sagyngaliyev — @abdurrr2011](https://github.com/abdurrr2011). A school-appointed teacher or counsellor should own admissions-data review; technical releases and school access require a designated maintainer.
