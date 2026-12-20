# Healthcare-API-Assessment

Fetches patient records from the KSense assessment API, scores each patient's risk, and builds the alert lists for `POST /api/submit-assessment`.

## Running it

```bash
npm install
cp .env.example .env        # or create .env with KSENSE_API_KEY and KSENSE_BASE_URL (ending in /api)
npm start                   # fetch, parse, score and build the payload
npm test                    # unit tests (no network)
npm run typecheck
```

## How it works

| File | Job |
|---|---|
| `src/client.ts` | Fetches every page of `/patients` and accepts both response shapes the API sends |
| `src/utils/retryLogic.ts` | Retries 429, 500 and 503 responses with backoff, and honours the API's wait time |
| `src/parse.ts` | Turns raw values into numbers, or `null` when they are missing or invalid |
| `src/score.ts` | Blood pressure, temperature and age risk points |
| `src/payload.ts` | Builds `high_risk_patients`, `fever_patients` and `data_quality_issues`, and submits them |

Scoring rules:

- **Blood pressure:**
  - Normal: under 120/80, 0 points.
  - Elevated: systolic 120–129 and diastolic under 80, 1 point.
  - Stage 1: systolic 130–139 or diastolic 80–89, 2 points.
  - Stage 2: systolic 140 or more, or diastolic 90 or more, 3 points.

  When the two numbers fall in different stages, the higher stage counts.
- **Temperature:** up to 99.5°F is 0 points, 99.6–100.9°F is 1 point, and 101.0°F or more is 2 points.
- **Age:** under 40 is 0 points, 40–65 (inclusive) is 1 point, and over 65 is 2 points.
- **Missing or invalid values** score 0 for their category and put the patient in `data_quality_issues`.

A patient is high risk at a total of 4 or more, and has a fever at 99.6°F or more.

## How I verified this

**Automated tests (`npm test`, 80 tests, no network):**

- `tests/score.test.ts` covers:
  - Every scoring boundary: 119/79, 120/79, 129/79, 130/79, 139/79, 140/79, 119/80, 119/89 and 119/90; 99.5, 99.6, 100.9 and 101.0°F; ages 39, 40, 65 and 66.
  - Blood pressure readings whose systolic and diastolic fall in different stages, such as 125/85, 145/85, 135/95 and 115/92.
- `tests/payload.test.ts` covers:
  - Each invalid or missing value (`null`, missing, `""`, `"150/"`, `"/90"`, `"INVALID"`, `"N/A"`, `"fifty-five"`, `"unknown"`, `"TEMP_ERROR"`), checking that it scores 0 and is reported as a data quality issue.
  - The edges of the high-risk and fever lists: a score of exactly 4, and 99.5°F against 99.6°F.
- `tests/client.test.ts` mocks `fetch` and covers:
  - Pagination.
  - Both response shapes, including a mix of the two.
  - A 200 response with no patient array.
  - 500/503 retries, and 429 retries that wait for `retry_after`.
  - Giving up with a clear error.
  - No retry on a 401.

**Checked by hand against the live API:** I fetched every page slowly, several times, and logged the shape of each response. That showed things the documentation didn't:

- Some pages (3 of 20 in one run) come back as `{ patients, count, total_records, current_page, per_page }` instead of `{ data, pagination }`. My first version failed with "Page 2: no data array", then "Page 3", depending on the run.
- Rate limiting returns 429 with the wait in the body (`"retry_after": 28`) and no `Retry-After` header.
- 500 and 503 errors happen at random.
- With the fixes, a full fetch returned all 47 records: 47 unique IDs across 10 pages, matching `total_records`.



**What I'd test next with more time:**

- Read the full payload against the raw data by hand before using a submission attempt, and record the feedback from each attempt.
- Values the API might send that I haven't seen yet:
  - Decimal ages (`39.5`).
  - Out-of-range values (`age: -5`, `temperature: 200`, `"0/0"`).
  - Units in the text (`"98.6°F"`, which is currently treated as invalid).
  - Duplicate patient IDs across pages.
- Request timeouts (the `AbortSignal` path in `retryLogic`), and a 429 on every retry.
- An end-to-end test of `main()` against a mocked API, including the submit call.

## AI usage

**Tools:** Claude Code (Claude Opus 5.5) in VS Code.

**What I used it for:**

- Fixing TypeScript errors, such as `fetchAllData` being typed as returning `string[]`.
- Finding the cause of the intermittent "no data array" failure, and fixing the retry logic.
- Writing the test suite and drafting this README.

**What it got wrong, and how it was caught:**

1. **It kept a scoring rule the spec contradicts.** When it rewrote `calculateScore`, it kept the existing behaviour where a missing blood pressure makes the whole score `null`. It flagged this as a question, but didn't fix it until I pasted the requirement that invalid values "should score 0". Under the old rule, a patient over 65 with a high fever (2 + 2 = 4) was left off the high-risk list. There is now a test for that case.
2. **Its probing of the live API hit the rate limit.** It requested pages too fast and got a run of 429s. That was harmless, because fetching doesn't use submission attempts, but it's why the second probe waited for `retry_after`.
