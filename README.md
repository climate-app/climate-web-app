# MyClimate (Climometer)

MyClimate is an Express/EJS website for exploring observed and projected local climate conditions for NSW addresses, alongside climate-related parliamentary voting records where available.

## Quick start (offline sample data)

Requires Node.js 20 or newer and npm. From the repository root:

```sh
npm install
cp .env.example .env
npm start
```

Open http://localhost:8081 and select **Explore a sample report**. Demo mode uses the repository's existing test JSON files directly, with no external climate API or address database. Sample data are explicitly identified as illustrative and never attached to a real property. The external chart library is optional: yearly values remain in an accessible data table.

## Live data configuration

Set `USETESTDATA=false` and configure the environment on the server (not in browser scripts):

- `ENV`: dev or prod; `PORT` overrides `PORTDEV` (8081) or `PORTPROD` (8080).
- `INDRAKEY`: server-side IndraWeb key; `INDRA_HOST`: climate data host.
- `SEARCHKEY`: server-side Meilisearch key with search-only access to `addresses2`; `SEARCH_HOST`: Meilisearch endpoint, including any reverse-proxy prefix (default is `https://www.myclimate.com.au/address`).
- `DATA_DIR`: shared data folder, defaults to `data` in working directory.

Live address reports require these external files:

- `address-id-coordinates-mp-id-gnaf-core-columns.csv`, columns `id,LATITUDE,LONGITUDE,MP_ID`.
- `address-id-labels-nsw.psv`, columns `id|label`.
- `theyvoteforyou/persons/person-<numeric id>.json` (optional representative voting data).
- `theyvoteforyou/climate-policy-vote-counts.json` and `climate-key-messages-subcluster.json` (optional datasets for existing JSON routes).

Address data preparation: [address G-NAF / CED / MP data wrangling](https://github.com/climate-app/adddress-gnaf-ced-mp-data-wrangling). Parliamentary votes: [They Vote For You](https://theyvoteforyou.org.au/). Verify address coverage, electoral mapping dates and climate model provenance with the data providers. The regional climate summary is not displayed until a correct spatial region join is available.

## Development and verification

```sh
npm run buildFiles
npm test
npx playwright install chromium
npm run test:ui
```

`npm run startDev` watches source assets and restarts the local server. The bundle build uses deterministic concatenation with no external shell utilities. `GET /healthz` indicates process health and configured mode, not availability of external datasets. The browser never receives the Meilisearch or climate API key. Address search uses a POST request with debouncing to avoid putting the address text into query-string logs. Live reports carry `Cache-Control: private, no-store`; ensure reverse-proxy access logs and retention are configured appropriately.

## Deployment notes

Existing installation instructions use PM2 with separate dev and prod directories and Nginx. Start the staged version first with its appropriate environment, shared data, keys and dependencies. Test address search, representative joins, report rendering and external provider connectivity before changing the production process. `yarn start` remains compatible where the existing server uses Yarn because build scripts no longer invoke Yarn themselves; however, npm is the documented development path.

Do not publish `.env`, production data or service keys. The retired `/meilikey` endpoint now returns HTTP 410 and development environment dumps are not mounted. Rotate any previously exposed credential if it was not strictly limited to public address search. Apply edge rate limiting and request timeouts in the reverse proxy.

## Scientific scope

The climate API requests 1993–2022 observations and 2016–2045 projections under RCP 4.5 and RCP 8.5. Actual valid years are shown, and models are weighted equally over shared years. Model-mean ranges are descriptive, not confidence intervals; the periods overlap and differences are not single-year forecasts. Fire weather is an FFDI threshold indicator, not building-level fire risk. Rainfall, flood, coastal inundation, building vulnerability and nationwide coverage are deliberately not represented as completed features.
