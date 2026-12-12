# False-Belief / Unexpected Transfer Task (Web)

`H000106` is the browser-native companion to canonical `T000106-false-belief-task`.

The web task preserves the eight conditions crossing first-/second-order belief, true/false belief, and initial left/right location; the fixation → setup → perspective → transfer → return → belief question → reality control → memory control → ITI procedure; F/J spatial responses; 4-second human response ceilings; practice feedback; and control-qualified belief scoring. All story elements remain original geometric primitives.

The shared `psyflow-web` runner owns participant registration, fullscreen/cursor policy, force quit, raw event capture, reduction, and CSV/JSON export. This task repo contains no app shell and does not import jsPsych directly.

See `transfer_node.md` for the explicit Python-to-Web alignment matrix and validation record.

## Sessions and scoring

Human registration runs 4 practice and 32 scored stories. The demo button runs 2 practice and 4 test stories covering both belief orders and statuses with balanced starting sides. Timing remains unchanged. Demo rows are synthetic.

Each story exports `subject_id`, `run_mode`, `synthetic_fixture`, `schedule_seed`, `block_seed` and `is_practice`. Filter to human, non-synthetic, non-practice rows for analysis. Within each runtime the participant determines the human schedule seed. Scored blocks use that seed plus the one-based block number. Fixed practice records the base seed. Python and browser participant hashing differ, so compare condition counts across platforms rather than expecting identical order.

Each question exports its response, correct key, correctness, timeout and RT in seconds. A missing key leaves RT empty. Any missing answer makes `any_timed_out` true and `outcome` equal to `timeout`. The displayed timeout count covers belief questions only. `controls_passed` requires reality and memory to be correct. `qualified_belief_correct` and `response_correct` require all three answers correct. Summaries exclude practice. `qualified_accuracy` divides all-three-correct trials by all scored trials. `conditional_accuracy` uses only trials passing both controls as denominator and is null (displayed as —) if none passed.

## Repository dispatch token

The update workflow requires the repository secret `TASKBEACON_ORG_DISPATCH_TOKEN`. Use an organization-authorized fine-grained token with access to `TaskBeacon/psyflow-web` and **Contents: Read and write** permission. `Actions: write` alone is not sufficient for `repository_dispatch`; organization approval may also be required.
