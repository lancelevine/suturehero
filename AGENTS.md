# SutureHero — instructions for AI coding agents

This file is read by **both** ChatGPT Codex (`AGENTS.md`) and Claude Code
(`CLAUDE.md` imports this file). Keep all shared rules here so both agents
follow the same ones. The project owner is Lance Levine.

## The handoff log — read it first, write to it last

`docs/AGENT_HANDOFF.md` is how the agents (and Lance) tell each other what
changed. Every working session must:

1. **Before starting:** `git pull origin main`, then read the top of
   `docs/AGENT_HANDOFF.md` (the *Status* block and the newest few entries).
   If *Status → In progress* names another agent's unfinished work in the same
   files, stop and ask Lance before editing those files.
   Entries older than about two weeks are moved to `docs/archive/` to keep the
   log short; search there for history (e.g. "see handoff log" references).
2. **While working:** set *Status → In progress* to your agent name and a
   one-line description, and commit/push that change first if the work will
   take more than one commit.
3. **When finishing:** add a new entry at the top of the *Log* section (format
   is in that file), update *Status* (clear *In progress*, update *Known
   issues* / *Next up*), and commit it in the same commit as the work or right
   after.

Keep entries short and factual: what changed, which files, how it was checked,
and what Lance still needs to test by hand (especially anything needing a real
camera, which agents cannot test). Add those items to `docs/HARDWARE_TEST_CHECKLIST.md` too.

## Working on `main` without conflicts

- Lance commits directly to `main`; there is no PR review step.
- Only one agent should be working at a time. The *In progress* line is the
  lock.
- Pull before you start and again right before you push. If the push is
  rejected, `git pull --rebase origin main`, re-run checks, then push.
- Make small, focused commits. Do not mix reformatting or refactoring with
  behavior changes, and do not reformat code you did not otherwise change —
  large whitespace diffs in `src/tracking.ts` or `src/main.ts` are the most
  likely source of conflicts.
- Never force-push `main`.
- Commit messages: imperative summary line (e.g. `Fix stripe threshold for
  small balls`), then a short body saying why.

## Lance's standing preferences: speed and deployment

- Keep each change focused. Record additional findings as separate follow-ups
  rather than expanding the current task.
- Run targeted checks locally; let deployment CI run the full unit suite.
  Do not repeat broad checks without new changes or a concrete unresolved risk.
- Deploy once the relevant checks pass. Lance has authorized deployment
  without asking again. Do not wait for a deploy to finish or send a later
  completion update; continue with the next item and check the deploy's
  result (`gh run list`) at the start of the next session or work item
  (changed 2026-12-07).
- Flag investigations likely to exceed 5–10 minutes early, so Lance can
  redirect the work. This is a progress update, not a routine approval gate.
- Respect the shared agent lock and avoid duplicating Claude's work.
- These preferences supersede the former requirement to run the full suite
  locally before every commit. Documentation-only changes need a diff check,
  not application tests or a build.

## Large reworks and open decisions (agreed 2026-11-30)

- Follow the *Work order* at the top of `ROADMAP.md`.
- Build large reworks (knot physics, stereo, forcing) behind a switch with the
  old behaviour as the default. Make the new one the default only after its
  checks pass, and keep the old one selectable for a while.
- Decide reversible things yourself and log them. Anything irreversible,
  clinical, or changing what a score means goes on a *Questions for Lance* list
  in the handoff Status; work on something else meanwhile.
- Keep adding features; replace outdated code when a feature supersedes it.
- **Step back regularly.** Before starting each work-order step, after any
  area fails twice, and in each daily summary, answer in the handoff log:
  (1) What is slowing development down (reruns, flaky or brittle checks, slow
  CI, manual workarounds)? Fixing that comes first. (2) Is there a simpler way
  to get the result (e.g. freeze finished knots instead of simulating them)?
  (3) Are we solving the right problem? Propose changes to Lance instead of
  quietly working around them.
- **Review your own code.** After each batch of commits (at least once per
  work-order step), run an automated code review of the new commits and fix
  real findings before moving on; note the review in the handoff entry.

## Checks appropriate to the change

Use **Node 24** (see `.nvmrc`). Sessions on the `suturehero` cloud environment (since 2026-12-20) start with Node 24
in `/opt/node24/bin`, `npm ci` done and js-aruco2 in `/opt/aruco/package/src` (use as `ARUCO_LIBRARY_DIR`). Some physics tests are sensitive to tiny
floating-point differences between Node versions and fail on Node 22 (the
Demo test does). Cloud sandboxes may only have Node 22: check `node -v`, and if
needed download the latest v24 Linux tarball from nodejs.org/dist into a scratch
folder and put its `bin` first on `PATH`.

Install dependencies with `npm ci` when needed, not for every edit. For code
changes run relevant tests (`npm run test:changed` runs only tests affected by uncommitted
changes; or `npx vitest run src/path/File.test.ts`),
`npx tsc --noEmit`, and a production build when relevant (`npm run build`).
The GitHub Pages deploy (`.github/workflows/deploy.yml`) runs the full unit
suite, split over 4 machines (`vitest run --shard=k/4`, since 2026-12-20), and will not publish on
failure. Locally, `--maxWorkers=4` runs a suite about twice as fast as the configured 2 workers
(the config keeps 2 for CI's timing-sensitive physics tests). Reserve a local full suite for a
specific risk or explicit request.

Browser checks in `scripts/check-*.mjs` need `npm run dev` running and use
local Chromium (Playwright). Run them one at a time when a change touches the
area they cover. Since 2026-11-26 the deploy workflow also runs a fast, reliable
set through `scripts/ci-browser-checks.mjs` (its own dev server; list in
`DEFAULT_CHECKS`) and does not deploy if one fails. Run the same locally with
`node scripts/ci-browser-checks.mjs [check-name ...]`. CI splits the list into 8
shards on separate machines (`CI_SHARD=k/8`, balanced by `CHECK_SECONDS`; add a
slow new check's time there). Pushes that change only `docs/**` or Markdown files
do not run the deploy workflow (since 2026-12-19). Add a check to that list
only if it passes reliably in a software-rendered browser.

- `CHROMIUM_PATH` sets the browser binary (default `/usr/bin/chromium`);
  `SUTURE_TEST_URL` sets the dev server URL (default port 5173).
- Marker checks load js-aruco2 from jsDelivr. In a sandbox without that CDN,
  get the same version from the npm registry and point at it:
  `npm pack js-aruco2@2.0.0 && tar xzf js-aruco2-2.0.0.tgz` (in a scratch
  folder), then `ARUCO_LIBRARY_DIR=<that folder>/package/src`.
- Useful set for tracking changes: `check-tracking-storage`,
  `check-camera-controls`, `check-tracking-motion`, `check-driver-depth`,
  `check-ring-handoffs`, `check-calibration-preview`, `check-profiler`.
  (The camera jaw checks were removed with camera jaw tracking in build 0.205.)
- iPhone start-up (`src/ui/iphoneStart.ts`, iPhone camera mode): run
  `check-iphone-start`.
- Demo button (`src/demo/`): run `src/demo/freeKnotDemo.test.ts` (about a
  minute) and `check-demo` (about 12 minutes in a software-rendered sandbox; `SUTURE_DEMO_SHORT=1` stops at the
  first locked knot, about 3 minutes, enough for most edits;
  `SUTURE_DEMO_TRACE=1` prints the captions as it goes).
- OV9281 recognition by camera name (`cameraModeForLabel`, `openCamera` in
  `src/input/cameraDevices.ts`): run `check-ov9281-detect`.
- Bluetooth jaw sensor (`src/ui/HallSensorPanel.ts`, `src/input/BleHallSensorSource.ts`):
  run `check-hall-sensor` (fake Web Bluetooth device).
- Sandbox changes (free passes, thread, tears, replay, session panel): run
  `check-sandbox` (uses the development-only `window.__sutureHeroSandbox`
  hook in `src/main.ts`), plus `check-layout` and `check-free-tying`.
- `SUTURE_CAMERA_PRESET=ov9281` makes the shared synthetic camera
  (`scripts/synthetic-camera.mjs`) rehearse the OV9281s: 1280×800,
  monochrome, 120 fps, camera type set to match. Single-camera checks pass
  with it (2026-11-08). Two-camera checks rescale their calibration to the
  preset (`presetCalibration`; `check-handle-jaws-stereo` renders natively at
  the preset size); with it `check-stereo-motion` passes and
  `check-stereo-rig-faces` exceeds its 3 px fit limit (upscaled 2D scene).
  In this sandbox (software rendering) two 1280×800 synthetic cameras deliver
  frames 150–240 ms apart, so stereo pairing (limit 120 ms) drops out there;
  a sandbox limit, not a tracking bug.
- Flaky: `check-depth-stability` (~40–60% pass in this sandbox, mostly synthetic frame timing per the 2026-12-14 log; also on
  build 0.132; the 6/6 after the sub-pixel corner fix did not hold up)
  (see handoff log).

Browser checks should reach app internals through development-only hooks, not
by rewriting served source: `window.__sutureHeroSandbox` (main page objects,
including `tools`) and `devTestFlag(name)` in `src/input/testHooks.ts` (a
`window.<name>` switch read only in dev builds). Since 2026-11-30 no default CI
check rewrites source. A few optional variants still do (`check-driver-depth`
with `SUTURE_SIZE_DEPTH`/`SUTURE_DEPTH_NOISE`, `check-stereo-motion` with
`SUTURE_STEREO_DELAY`); update them if you move the code they patch. Serving a
stand-in worker file (`arucoWorker.ts`, `WorkerDetector.ts`) is fine.

Never weaken a test threshold just to make it pass. If a limit is genuinely
wrong, say why in the commit message and the handoff entry.

## Versioning

- The user-facing build number is `APP_BUILD` in `src/main.ts` (shown as
  `BUILD 0.xx` in the header, whose markup is in `src/ui/practicePageMarkup.ts`
  since 2026-11-26). Bump it for each user-visible change. Also update `build` in
  `performanceContext` in `src/tracking.ts` (shown in exported profiles).
- `node scripts/release-notes.mjs --build 0.NNN --title "..." --changelog <text|file> --handoff <text|file> [--checklist <text|file>]`
  does the bump in both files and inserts the CHANGELOG, handoff and checklist entries (`--dry-run` to preview).
- Describe the change for Lance in the handoff entry. (The README currently
  also contains per-build notes; that history is planned to move to
  `CHANGELOG.md`.)

## Current hardware and priorities (as of 2026-11-07)

- **Camera:** one camera day to day. Stereo (two cameras) is the goal but does
  not yet track well. Do not break the single-camera path while working on
  stereo.
- **Upcoming cameras:** two OV9281 USB 2.0 webcams — **monochrome**, global
  shutter, 1280×800 at up to 120 fps (MJPEG). Implications: the camera
  request (`CAMERA_REQUEST` in `src/input/cameraDevices.ts`) must ask for
  1280×800 and a high frame rate instead of 1080p/30 fps; markers cover fewer pixels than at
  1080p; the two cameras are not hardware-synchronized. Keep current cameras
  working until Lance has switched.
- **Tracker:** the **8-face ring** (`ring8`) is the one in use. The black
  ArUco square is **12 mm**, measured by Lance; 16 mm is the surrounding
  white label, not the detected black-square edge. The physical pads remain
  19 mm. The prism and
  6-face paths still exist; don't remove them without asking.
- **Jaws:** measured only by the **Bluetooth Hall-sensor board** (nRF52840 +
  OH49E, firmware in `firmware/hall-jaw/`, app side `src/ui/HallSensorPanel.ts`).
  All camera jaw tracking (coloured/striped/white balls, marker-relative
  tracker, handle prism) was removed in build 0.205 at Lance's request; do not
  re-add it without asking.
- **Purpose:** intended for training medical students/residents in standard
  suturing and microsurgery, and for research. Be accurate about what is
  validated: say "approximate" or "synthetic test only" when that's the truth.
  Never claim clinical accuracy.

## Project map

- `index.html` → `src/main.ts`: practice scene (Three.js), UI, keyboard and
  camera-driven instruments.
- `tracking.html` → `src/tracking.ts`: camera tracking setup (also embedded in
  the main page). Talks to `main.ts` through `suturehero:*` window events or
  `postMessage`.
- `src/input/`: tracking, calibration, marker/ball detection, workers.
  Camera device handling (requested resolution/frame rate, device lists,
  remembered cameras) is in `src/input/cameraDevices.ts`.
- `src/suture/`, `src/tissue/`, `src/gameplay/`: thread/knot physics, tissue,
  practice-session logic. These are well unit-tested; keep it that way.
- `src/scene/`, `src/visuals/`, `src/ui/`: rendering and UI.
- `scripts/`: browser checks, OpenCV.js build, stereo calibration solver
  (Python).

`src/tracking.ts` and `src/main.ts` are very large. When you add logic, prefer
putting it in a new tested module under `src/input/` (or the relevant folder)
and calling it from those files, rather than growing them further.
`src/fileSize.test.ts` enforces this: it fails if either file passes its
line limit (run `npx vitest run src/fileSize.test.ts` after editing either file: it
counts lines differently from `wc -l`). Put a feature's wiring (buttons, URL settings, per-frame updates)
in its module behind a mount function, and register instruction-line text with
`InstructionNotes` (`src/ui/instructionNotes.ts`). Lower the limits as files
shrink; never raise them to make a change fit.

## Metric definitions

`docs/METRICS.md` lists every scoring module (`src/gameplay/`, `src/gameplay/drills/`)
with its description and exported tuning values, generated from the code. After
adding or changing a metric, run `node scripts/metric-definitions.mjs`;
`src/docs/metricDefinitions.test.ts` fails when the document is out of date.
Keep each module's header comment accurate (what it measures, units, and
whether values are approximate or illustrative): it is the documentation.

## Code style

- TypeScript, strict mode. No new `any` without a reason.
- Write new or changed code readably: one statement per line where practical,
  descriptive names, named constants for tuning values (with units, e.g.
  `MAX_GAP_MS`). Do not mass-reformat existing code in a feature commit.
- Add or update a unit test next to the module (`Foo.ts` → `Foo.test.ts`) for
  any behavior change.
- Browser storage keys start with `suturehero.` and end with a version
  (e.g. `suturehero.jawTracking.v2`) so saved data can be migrated.
