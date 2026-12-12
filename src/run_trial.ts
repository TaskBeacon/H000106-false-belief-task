import {
  set_trial_context,
  type StimBank,
  type TaskSettings,
  type TrialBuilder,
  type TrialSnapshot
} from "psyflow-web";

import { buildScene, correctKey, factors, resolveTrialPlan, type Question, type SettingsView } from "./utils";

function triggerMap(settings: SettingsView): Record<string, number> {
  const raw = settings.triggers as Record<string, unknown>;
  const nested = raw?.map;
  return (nested && typeof nested === "object" ? nested : raw) as Record<string, number>;
}

function response(snapshot: TrialSnapshot, unitLabel: string): string {
  const value = snapshot.units[unitLabel]?.response;
  return value === null || value === undefined ? "" : String(value).toLowerCase();
}

function responseRt(snapshot: TrialSnapshot, unitLabel: string): number | null {
  const value = snapshot.units[unitLabel]?.rt;
  return response(snapshot, unitLabel) && typeof value === "number" ? value : null;
}

function phaseContext(
  trial: TrialBuilder,
  conditionId: string,
  phase: string,
  deadline: number,
  validKeys: string[],
  taskFactors: Record<string, unknown>,
  stimId: string
) {
  return {
    trial_id: trial.trial_id,
    phase,
    deadline_s: deadline,
    valid_keys: validKeys,
    block_id: trial.block_id,
    condition_id: conditionId,
    task_factors: taskFactors,
    stim_id: stimId
  };
}

export function runTrial(
  trial: TrialBuilder,
  condition: string,
  options: {
    settings: TaskSettings & Record<string, unknown>;
    stimBank: StimBank;
    block_idx: number;
    is_practice: boolean;
  }
): TrialBuilder {
  const settings = options.settings as SettingsView;
  const plan = resolveTrialPlan(condition);
  const triggers = triggerMap(settings);
  const planFactors = factors(plan);
  const leftKey = String(settings.left_key).toLowerCase();
  const rightKey = String(settings.right_key).toLowerCase();
  const responseKeys = (settings.response_keys as unknown[]).map((value) => String(value).toLowerCase());
  const responseTrigger = { [leftKey]: triggers.response_left, [rightKey]: triggers.response_right };

  Object.entries({
    subject_id: settings.subject_id,
    run_mode: settings.run_mode,
    synthetic_fixture: settings.run_mode === "demo",
    schedule_seed: settings.overall_seed,
    block_seed: options.is_practice ? settings.overall_seed : settings.block_seed[options.block_idx],
    condition_id: plan.condition_id,
    block_idx: options.block_idx,
    ...planFactors,
    is_practice: options.is_practice
  }).forEach(([key, value]) => trial.setTrialState(key, value));

  const fixationDuration = Number(settings.fixation_duration);
  const fixation = trial.unit("fixation").addStim(options.stimBank.get("fixation"));
  set_trial_context(fixation, phaseContext(trial, plan.condition_id, "fixation", fixationDuration, [], planFactors, "fixation"));
  fixation.show({ duration: fixationDuration, onset_trigger: triggers.fixation_onset }).to_dict();

  const storyPhases = [
    ["story_setup", "setup_duration", "setup_onset"],
    ["perspective_event", "perspective_duration", `perspective_${plan.belief_order}_${plan.belief_status}`],
    ["unexpected_transfer", "transfer_duration", "transfer_onset"],
    ["agent_return", "return_duration", "return_onset"]
  ] as const;
  storyPhases.forEach(([phase, durationKey, triggerKey]) => {
    const duration = Number(settings[durationKey]);
    const unit = trial.unit(phase).addStim(...buildScene(options.stimBank, settings, plan, phase));
    set_trial_context(unit, phaseContext(trial, plan.condition_id, phase, duration, [], planFactors, `${plan.condition_id}_${phase}`));
    unit.show({ duration, onset_trigger: triggers[triggerKey] }).to_dict();
  });

  const timeout = Number(settings.question_timeout);
  const questions = [
    ["belief", "belief_question", `belief_${plan.belief_order}_onset`],
    ["reality", "reality_control", "reality_question_onset"],
    ["memory", "memory_control", "memory_question_onset"]
  ] as const;
  questions.forEach(([question, phase, triggerKey]) => {
    const expected = correctKey(plan, question as Question, leftKey, rightKey);
    const questionFactors = { ...planFactors, question, correct_key: expected };
    const unit = trial.unit(phase).addStim(...buildScene(options.stimBank, settings, plan, phase));
    set_trial_context(unit, phaseContext(trial, plan.condition_id, phase, timeout, responseKeys, questionFactors, `${plan.condition_id}_${phase}`));
    unit.captureResponse({
      keys: responseKeys,
      correct_keys: [expected],
      duration: timeout,
      onset_trigger: triggers[triggerKey],
      response_trigger: responseTrigger,
      timeout_trigger: triggers.response_timeout
    }).to_dict();
  });

  const anyTimeout = (snapshot: TrialSnapshot) => questions.some(([, phase]) => !response(snapshot, phase));
  const qualified = (snapshot: TrialSnapshot) => {
    const belief = response(snapshot, "belief_question") === correctKey(plan, "belief", leftKey, rightKey);
    const reality = response(snapshot, "reality_control") === correctKey(plan, "reality", leftKey, rightKey);
    const memory = response(snapshot, "memory_control") === correctKey(plan, "memory", leftKey, rightKey);
    return belief && reality && memory;
  };

  if (options.is_practice) {
    const feedbackDuration = Number(settings.feedback_duration);
    const feedback = trial.unit("practice_feedback").addStim((snapshot) => {
      if (anyTimeout(snapshot)) return options.stimBank.get("feedback_timeout");
      return options.stimBank.get(qualified(snapshot) ? "feedback_correct" : "feedback_incorrect");
    });
    set_trial_context(feedback, phaseContext(trial, plan.condition_id, "practice_feedback", feedbackDuration, [], planFactors, "practice_feedback"));
    feedback.show({
      duration: feedbackDuration,
      onset_trigger: (snapshot) => triggers[qualified(snapshot) ? "feedback_correct" : "feedback_incorrect"]
    }).to_dict();
  }

  const itiDuration = Number(settings.iti_duration);
  const iti = trial.unit("iti").addStim(options.stimBank.get("blank"));
  set_trial_context(iti, phaseContext(trial, plan.condition_id, "iti", itiDuration, [], planFactors, "blank"));
  iti.show({ duration: itiDuration, onset_trigger: triggers.iti_onset }).to_dict();

  trial.finalize((snapshot, _runtime, helpers) => {
    const beliefResponse = response(snapshot, "belief_question");
    const realityResponse = response(snapshot, "reality_control");
    const memoryResponse = response(snapshot, "memory_control");
    const beliefCorrectKey = correctKey(plan, "belief", leftKey, rightKey);
    const realityCorrectKey = correctKey(plan, "reality", leftKey, rightKey);
    const memoryCorrectKey = correctKey(plan, "memory", leftKey, rightKey);
    const beliefCorrect = beliefResponse === beliefCorrectKey;
    const realityCorrect = realityResponse === realityCorrectKey;
    const memoryCorrect = memoryResponse === memoryCorrectKey;
    const controlsPassed = realityCorrect && memoryCorrect;
    const qualifiedBeliefCorrect = beliefCorrect && controlsPassed;
    const values: Record<string, unknown> = {
      belief_response: beliefResponse,
      belief_rt: responseRt(snapshot, "belief_question"),
      belief_correct_key: beliefCorrectKey,
      belief_correct: beliefCorrect,
      belief_timed_out: beliefResponse === "",
      reality_response: realityResponse,
      reality_rt: responseRt(snapshot, "reality_control"),
      reality_correct_key: realityCorrectKey,
      reality_correct: realityCorrect,
      reality_timed_out: realityResponse === "",
      memory_response: memoryResponse,
      memory_rt: responseRt(snapshot, "memory_control"),
      memory_correct_key: memoryCorrectKey,
      memory_correct: memoryCorrect,
      memory_timed_out: memoryResponse === "",
      controls_passed: controlsPassed,
      qualified_belief_correct: qualifiedBeliefCorrect,
      response_correct: qualifiedBeliefCorrect,
      any_timed_out: anyTimeout(snapshot),
      outcome: anyTimeout(snapshot) ? "timeout" : qualifiedBeliefCorrect ? "correct" : "incorrect"
    };
    Object.entries(values).forEach(([key, value]) => helpers.setTrialState(key, value));
  });
  return trial;
}

export { runTrial as run_trial };
export default runTrial;
