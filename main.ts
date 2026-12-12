import {
  BlockUnit,
  StimBank,
  SubInfo,
  TaskSettings,
  TrialBuilder,
  mountTaskApp,
  next_trial_id,
  parsePsyflowConfig,
  reset_trial_counter,
  set_trial_context,
  type CompiledTrial,
  type ReducedTrialRow
} from "psyflow-web";

import { runTrial } from "./src/run_trial";
import { sessionSettings, summarizeTrials, type SettingsView } from "./src/utils";

const TASK_ID = "H000106-false-belief-task";

async function loadConfig() {
  const response = await fetch(new URL("./config/config.yaml", import.meta.url));
  if (!response.ok) throw new Error(`Failed to load config: ${response.status} ${response.statusText}`);
  return parsePsyflowConfig(await response.text(), import.meta.url);
}

function triggerMap(settings: SettingsView): Record<string, number> {
  const raw = settings.triggers as Record<string, unknown>;
  const nested = raw?.map;
  return (nested && typeof nested === "object" ? nested : raw) as Record<string, number>;
}

function signalStage(stimBank: StimBank, id: string, trigger: number, trialIndex: number): CompiledTrial {
  const trial = new TrialBuilder({ trial_id: id, block_id: id, trial_index: trialIndex, condition: id }).excludeFromReduced();
  const unit = trial.unit(id).addStim(stimBank.get("blank"));
  set_trial_context(unit, {
    trial_id: id,
    phase: id,
    deadline_s: 0.001,
    valid_keys: [],
    block_id: id,
    condition_id: id,
    task_factors: { stage: id },
    stim_id: "blank"
  });
  unit.show({ duration: 0.001, onset_trigger: trigger });
  return trial.build();
}

function waitScreen(
  stimBank: StimBank,
  id: string,
  stimId: string,
  trialIndex: number,
  values?: (rows: ReducedTrialRow[]) => Record<string, unknown>
): CompiledTrial {
  const trial = new TrialBuilder({ trial_id: id, block_id: id, trial_index: trialIndex, condition: id }).excludeFromReduced();
  const unit = trial.unit(id).addStim(
    values
      ? (_snapshot, runtime) => stimBank.get_and_format(stimId, values(runtime.getReducedRows()))
      : stimBank.get(stimId)
  );
  set_trial_context(unit, {
    trial_id: id,
    phase: id,
    deadline_s: null,
    valid_keys: ["space"],
    block_id: id,
    condition_id: id,
    task_factors: { stage: id },
    stim_id: stimId
  });
  unit.waitAndContinue({ keys: ["space"] });
  return trial.build();
}

function compileTrial(
  settings: SettingsView,
  stimBank: StimBank,
  condition: string,
  blockId: string,
  blockIdx: number,
  trialIndex: number,
  isPractice: boolean
): CompiledTrial {
  const trial = new TrialBuilder({
    trial_id: next_trial_id(),
    block_id: blockId,
    trial_index: trialIndex,
    condition
  });
  runTrial(trial, condition, { settings, stimBank, block_idx: blockIdx, is_practice: isPractice });
  return trial.build();
}

function buildTrials(settings: SettingsView, stimBank: StimBank) {
  reset_trial_counter();
  const triggers = triggerMap(settings);
  const trials: CompiledTrial[] = [
    signalStage(stimBank, "experiment_start", triggers.experiment_start, -4),
    waitScreen(stimBank, "instruction_general", "instruction_general", -3),
    waitScreen(stimBank, "practice_intro", "practice_intro", -2)
  ];
  let trialIndex = 0;
  const practiceConditions = (settings.practice_conditions as unknown[]).map(String);
  practiceConditions.forEach((condition) => {
    trials.push(compileTrial(settings, stimBank, condition, "practice", 0, trialIndex++, true));
  });

  for (let blockIdx = 0; blockIdx < Number(settings.total_blocks); blockIdx += 1) {
    const blockNumber = blockIdx + 1;
    const blockId = `block_${blockNumber}`;
    trials.push(waitScreen(stimBank, `${blockId}_intro`, "block_intro", trialIndex++, () => ({
      block_num: blockNumber,
      total_blocks: Number(settings.total_blocks)
    })));
    trials.push(signalStage(stimBank, `${blockId}_start`, triggers.block_start, trialIndex++));
    const block = new BlockUnit({
      block_id: blockId,
      block_idx: blockIdx,
      settings,
      n_trials: Number(settings.trial_per_block)
    }).generate_conditions({ weights: settings.resolve_condition_weights() });
    block.conditions.forEach((condition) => {
      trials.push(compileTrial(settings, stimBank, condition, blockId, blockIdx, trialIndex++, false));
    });
    trials.push(signalStage(stimBank, `${blockId}_end`, triggers.block_end, trialIndex++));
    trials.push(waitScreen(stimBank, `${blockId}_break`, "block_break", trialIndex++, (rows) => ({
      block_num: blockNumber,
      total_blocks: Number(settings.total_blocks),
      ...summarizeTrials(rows, blockId)
    })));
  }

  trials.push(
    waitScreen(stimBank, "good_bye", "good_bye", trialIndex++, (rows) => summarizeTrials(rows)),
    signalStage(stimBank, "experiment_end", triggers.experiment_end, trialIndex++)
  );
  return trials;
}

export async function main(root: HTMLElement) {
  const parsed = await loadConfig();
  const settings = TaskSettings.from_dict(parsed.task_config) as SettingsView;
  settings.triggers = parsed.trigger_config;
  const stimBank = new StimBank(parsed.stim_config);
  return mountTaskApp({
    root,
    task_id: TASK_ID,
    task_name: "False-Belief / Unexpected Transfer Task",
    task_description: "Browser companion for canonical T000106: timed first- and second-order unexpected-transfer stories with matched true-belief controls and reality/memory checks.",
    settings,
    subInfo: new SubInfo(parsed.subform_config),
    stimBank,
    buildTrials: (subject) => buildTrials(sessionSettings(settings, subject.preview_mode === "demo"), stimBank)
  });
}

export default main;
