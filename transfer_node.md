# T000106 → H000106 Transfer Audit

## Canonical Source

`T000106-false-belief-task` is canonical. `H000106-false-belief-task` is a browser-native re-authoring produced only after the Python build, QA, simulations, and task-flow plot passed.

## Alignment Matrix

| Contract | Python canonical | Web port | Status |
|---|---|---|---|
| Identity | T000106 / `false-belief-task` | H000106 / same slug | aligned |
| Conditions | first/second order × false/true × left/right start | same eight labels | aligned |
| Scheduling | 4 practice; 2 × 16 scored; equal weights | same | aligned |
| Story phases | fixation → setup → perspective → transfer → return | same | aligned |
| Questions | belief → reality → initial-memory | same | aligned |
| Human timing | 0.5 → 1.8 → 2.2 → 1.8 → 1.0 s; 4 s/question; 0.5 s ITI | same | aligned |
| Responses | F left, J right | same | aligned |
| Belief semantics | false = initial; true = current; second order asks observer-about-target | same | aligned |
| Controls | current location + initial location | same | aligned |
| Scoring | belief accuracy, controls passed, qualified belief, RT, timeout | same fields and formulas | aligned |
| Reduced output | one logical row per story trial, including practice flag | same | aligned |

## Intentional Web-Only Differences

- Browser events use the same trigger map as the native mock driver.
- Human counts match. Demo has two practice and four test stories. Participant seed hashes vary by runtime.
- The shared runner owns fullscreen, cursor hiding, force quit, registration, and download UI.
- PsychoPy shapes are re-authored as `StimSpec` circle/rect/polygon/shape primitives.
- Text `wrapWidth` values use browser pixels (220–880 px) because the shared renderer maps this field to CSS pixels; content, anchors, and visual proportions remain aligned with the degree-based canonical task.
- Browser font rendering may vary by platform while Chinese strings and layout anchors remain config-aligned.

## Validation

All checks passed on 2026-08-24:

- TypeScript: `npx tsc -p ../H000106-false-belief-task/tsconfig.json --noEmit`.
- Logic: Vitest, 4/4 tests passed for condition decoding, correct-key mapping, invalid labels, practice exclusion, and control-qualified summaries.
- Contract: TAPS Web 5/5 checks passed, with 0 warnings and 0 failures.
- Integration build: the shared `psyflow-web` task manifest discovered H000106 and `npm run build:site` completed successfully.
- Visual browser review: instruction text, first-order setup, and second-order false-belief perspective rendered at the intended scale without clipping; browser-specific text widths and role-label positions were repaired after review.
- Browser behavior: all four practice conditions completed in canonical order. Reduced outcomes were `correct`, `incorrect`, `correct`, `correct`, deliberately covering both response branches while controls remained interpretable.
- Lifecycle/export: operator force quit produced an interrupted result with 4 reduced rows and 44 raw stage rows. Chromium confirmed downloads named `H000106-false-belief-task_raw.jsonl`, `H000106-false-belief-task_reduced.csv`, and `H000106-false-belief-task_reduced.json`.

## Integration

`.github/workflows/notify-psyflow-web.yml` sends `html-task-updated` to `TaskBeacon/psyflow-web` after pushes to `main`. The secret requires `Contents: Read and write` access to the target repository.
