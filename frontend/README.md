# FitCoach PWA

Run `npm run dev` in this directory. Validate changes with `npm test`, `npm run build`, and `npm run test:e2e` for user workflows. Production builds require an HTTPS API origin; see the [root README](../README.md) for environment setup. Playwright supplies its own test-only HTTPS service origins and requires Google Chrome and Playwright WebKit.

## App viewport

The app shell uses `src/appViewport.ts` to follow the browser's visible viewport in a tab. A full-width installed iPhone app uses its display height, accounting for orientation, because the layout viewport can remain shorter than the screen. The shell grows to move the actual navigation down and give the recovered space to content. Other installed windows use their window height. Installed mode switches to the visual viewport while an editing control has an on-screen keyboard open. Coach keeps its composer close to that viewport edge while the keyboard is open; Enter adds a line on touch devices, and the Send button sends the message. Top safe-area padding belongs to the shared shell so error banners, Coach, and workouts all stay below the status bar. Bottom controls use the larger of the home-indicator inset and any part of the full app height below the visible viewport, keeping them above native overlays while the bar background reaches the display edge. This padding updates as the visible viewport changes and resets in browser or keyboard mode.

## Account-scoped reads

IndexedDB remains the immediate local store. Shared app context contains the active `TrainingDB` instance, profile, exercise catalog, plans, schedule overrides, and shared actions. It does not load session or message history. Account-owned views unmount together on account changes.

Startup allows three seconds for Supabase session recovery before offering cached local access or sign-in. The account database and first screen read have a four-second window before a storage retry screen appears. Legacy data detection runs after the account’s training space opens.

`src/queries.ts` provides `useDatabaseQuery`: each subscription captures a particular database and tags its result with its dependency scope. Previous results cannot appear under a different account, session ID, date range, or search. `useActiveSessions` reads the existing status index. Queries stop when their consumer unmounts; sample Coach reads are disabled outside Coach unless a sample turn is still running.

`src/historyQueries.ts` contains the remaining read helpers:

- Journal pages use `[status+date+completedAt+id]`, newest first, with exclusive key cursors and a one-record lookahead. IDs resolve timestamp ties. Loaded pages remain reactive; a changed page boundary resets downstream pages rather than retaining stale or duplicated rows.
- Today reads its displayed calendar week and the current statistics week, an indexed completed count, and the latest completed workout. Workout detail reads one primary key. Previous performances scan completed workouts newest first until each requested exercise is found, returning only the relevant logged sets.
- Charts load only their selected date interval. History's all-time counts, set totals, exercise choices, and benchmarks stream completed snapshots into compact aggregates in a separate subscription. They remain independent of journal paging and text input. No extra persisted cache needs reconciliation after imports, corrections, or sync.
- Journal substring search preserves workout, snapshot exercise-name, and date matching. It runs only while the journal is open, after a 200 ms debounce. Matching counts still require a scan; page results retain only the requested matches. This is not a full-text search index.
- Sample Coach loads the newest 100 local messages in stable `[createdAt+id]` order, associated proposals, and five recently completed workouts. **Load older sample messages** widens the explicit window by 100. Older records remain in IndexedDB and backups. Live Coach conversations use authenticated server pages: the newest 100 messages load first, and **Load earlier messages** follows `nextBefore`. Loaded messages and proposal artifacts remain available across foreground refresh and turn recovery; account/conversation changes fence pending page responses.

Dexie version 4 adds indexes without rewriting training records or changing sync/outbox contracts. Full reads remain intentional for backup/export and other operations that require complete snapshots. All-time aggregation and rare exercise lookups can still scan a large history, but those reads do not run per search keystroke or active-set edit. Measure those costs before introducing derived stores that would need transactional maintenance across every write path.

## Coach decisions and backup caches

`src/planProposalDecision.ts` binds each plan approval, rejection, and status-recovery write to its originating database and verified account ID. The cache helper requires an explicit database and preserves newer/equal server versions, cloud tombstones, changed source versions, and pending local edits. UI results remain scoped to the originating account and conversation.

Backup validation distinguishes local sample proposals from server-backed display caches. Sample proposals require their local message and exercise references. Server-backed caches retain their validated plan snapshots without those local references, because live transcripts remain server-side and old exercise definitions can disappear. Import validates before replacement and retains all previous cache snapshots in the transactional recovery copy.


## Portfolio verification

- `npm run test:real-api` starts a real loopback API and a separate integration build on port 4175. It requires an acknowledged disposable PostgreSQL database; see the root portfolio guide. Identity verification is stubbed; API, migrations, SQL, IndexedDB and synchronization are real. The HTTP integration build is separate from production HTTPS validation.
- `npm run benchmark` records warm query/save p50/p95 measurements at 100, 1,000 and 5,000 sessions in `benchmark-results/history.json`. It uses real Chromium IndexedDB, excludes rendering/network/fixture setup, and cleans up its isolated database. `FITCOACH_BENCHMARK_CPU_RATE=4` enables a controlled CPU comparison.

See [the interview guide](../docs/portfolio-guide.md) for architectural decisions, commands and honest limits on these checks.
