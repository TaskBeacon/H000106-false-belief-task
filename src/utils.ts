import type { ReducedTrialRow, StimBank, StimRef, StimSpec, TaskSettings } from "psyflow-web";

export type BeliefOrder = "first" | "second";
export type BeliefStatus = "false" | "true";
export type Side = "left" | "right";
export type Question = "belief" | "reality" | "memory";
export type SettingsView = TaskSettings & Record<string, unknown>;

export interface TrialPlan {
  condition_id: string;
  belief_order: BeliefOrder;
  belief_status: BeliefStatus;
  initial_side: Side;
  current_side: Side;
  belief_side: Side;
}

const BOX_X: Record<Side, number> = { left: -4.2, right: 4.2 };

export function resolveTrialPlan(condition: unknown): TrialPlan {
  const label = String(condition);
  const parts = label.split("_");
  if (parts.length !== 3) throw new Error(`Unsupported false-belief condition: ${label}`);
  const [order, status, side] = parts;
  if (!["first", "second"].includes(order) || !["false", "true"].includes(status) || !["left", "right"].includes(side)) {
    throw new Error(`Unsupported false-belief condition: ${label}`);
  }
  const initialSide = side as Side;
  const currentSide: Side = initialSide === "left" ? "right" : "left";
  const beliefStatus = status as BeliefStatus;
  return {
    condition_id: label,
    belief_order: order as BeliefOrder,
    belief_status: beliefStatus,
    initial_side: initialSide,
    current_side: currentSide,
    belief_side: beliefStatus === "false" ? initialSide : currentSide
  };
}

export function correctKey(plan: TrialPlan, question: Question, leftKey: string, rightKey: string): string {
  const side = question === "belief" ? plan.belief_side : question === "reality" ? plan.current_side : plan.initial_side;
  return side === "left" ? leftKey : rightKey;
}

export function factors(plan: TrialPlan) {
  return {
    belief_order: plan.belief_order,
    belief_status: plan.belief_status,
    initial_side: plan.initial_side,
    current_side: plan.current_side,
    belief_side: plan.belief_side
  };
}

function container(side: Side): StimSpec[] {
  const x = BOX_X[side];
  const fillColor = side === "left" ? "#DBEAFE" : "#FFEDD5";
  const lineColor = side === "left" ? "#1D4ED8" : "#C2410C";
  return [
    { type: "rect", width: 4, height: 3, pos: [x, -1.2], units: "deg", fillColor, lineColor, lineWidth: 3 },
    { type: "rect", width: 4.15, height: 0.38, pos: [x, 0.45], units: "deg", fillColor: lineColor, lineColor, lineWidth: 1 }
  ];
}

function blueAgent(pos: [number, number]): StimSpec[] {
  const [x, y] = pos;
  return [
    { type: "circle", radius: 0.95, pos, units: "deg", fillColor: "#2563EB", lineColor: "#172033", lineWidth: 2 },
    { type: "circle", radius: 0.11, pos: [x - 0.3, y + 0.18], units: "deg", fillColor: "white", lineColor: "white" },
    { type: "circle", radius: 0.11, pos: [x + 0.3, y + 0.18], units: "deg", fillColor: "white", lineColor: "white" }
  ];
}

function purpleTarget(pos: [number, number]): StimSpec[] {
  const [x, y] = pos;
  return [
    { type: "polygon", edges: 3, size: 2.3, pos, units: "deg", fillColor: "#9333EA", lineColor: "#172033", lineWidth: 2 },
    { type: "circle", radius: 0.1, pos: [x - 0.25, y + 0.05], units: "deg", fillColor: "white", lineColor: "white" },
    { type: "circle", radius: 0.1, pos: [x + 0.25, y + 0.05], units: "deg", fillColor: "white", lineColor: "white" }
  ];
}

function starVertices(): Array<[number, number]> {
  return Array.from({ length: 10 }, (_, index) => {
    const angle = Math.PI / 2 + index * Math.PI / 5;
    const radius = index % 2 === 0 ? 1 : 0.45;
    return [radius * Math.cos(angle), radius * Math.sin(angle)] as [number, number];
  });
}

function objectStim(side: Side, order: BeliefOrder): StimSpec {
  const pos: [number, number] = [BOX_X[side], -0.9];
  if (order === "first") {
    return { type: "shape", vertices: starVertices(), size: 1.3, pos, units: "deg", fillColor: "#EAB308", lineColor: "#854D0E", lineWidth: 0.08 };
  }
  return { type: "polygon", edges: 4, size: 1.36, ori: 45, pos, units: "deg", fillColor: "#14B8A6", lineColor: "#115E59", lineWidth: 2 };
}

function transferArrow(plan: TrialPlan): StimSpec {
  const direction = plan.current_side === "right" ? "→" : "←";
  return { type: "text", text: direction, font: "Arial", height: 0.95, color: "#374151", pos: [0, 1], units: "deg" };
}

function captionKey(plan: TrialPlan, phase: string): string {
  if (phase === "story_setup") return `${plan.belief_order}_setup`;
  if (phase === "unexpected_transfer") return `${plan.belief_order}_transfer`;
  if (phase === "agent_return") return `${plan.belief_order}_return`;
  if (phase === "perspective_event") return `${plan.belief_order}_${plan.belief_status}_perspective`;
  throw new Error(`No caption for phase: ${phase}`);
}

export function buildScene(stimBank: StimBank, settings: SettingsView, plan: TrialPlan, phase: string): Array<StimRef | StimSpec> {
  const stimuli: Array<StimRef | StimSpec> = [...container("left"), ...container("right")];
  if (["belief_question", "reality_control", "memory_control"].includes(phase)) {
    const promptId = phase === "belief_question"
      ? (plan.belief_order === "first" ? "belief_prompt_first" : "belief_prompt_second")
      : phase === "reality_control" ? "reality_prompt" : "memory_prompt";
    stimuli.push(stimBank.get(promptId), stimBank.get("left_hint"), stimBank.get("right_hint"));
    if (phase === "belief_question") {
      if (plan.belief_order === "first") stimuli.push(...blueAgent([0, 2.1]));
      else stimuli.push(...blueAgent([-1.7, 2.1]), ...purpleTarget([1.7, 2.1]));
    }
    return stimuli;
  }

  const captions = settings.captions as Record<string, string>;
  stimuli.push(stimBank.get_and_format("story_caption", { caption: captions[captionKey(plan, phase)] }));
  if (phase === "story_setup") {
    stimuli.push(objectStim(plan.initial_side, plan.belief_order));
    if (plan.belief_order === "first") stimuli.push(...blueAgent([0, 2.4]), stimBank.get("role_first"));
    else stimuli.push(...blueAgent([-6.3, 2.4]), ...purpleTarget([6.3, 2.4]), stimBank.get("role_observer"), stimBank.get("role_target"));
  } else if (phase === "perspective_event") {
    stimuli.push(objectStim(plan.initial_side, plan.belief_order));
    if (plan.belief_order === "first") {
      if (plan.belief_status === "false") stimuli.push(...blueAgent([-7.2, -0.2]), stimBank.get("outside_label"));
      else stimuli.push(...blueAgent([0, 2.4]), stimBank.get("role_first"));
    } else {
      stimuli.push(
        { type: "rect", width: 2.8, height: 2.5, pos: [6.8, 2.4], units: "deg", fillColor: "#E5E7EB", lineColor: "#6B7280", lineWidth: 3 },
        ...purpleTarget([6.8, 2.4]),
        ...blueAgent([plan.belief_status === "false" ? -6 : 2.8, 2.4]),
        stimBank.get("window_label"),
        stimBank.get("role_target")
      );
      if (plan.belief_status === "false") stimuli.push(stimBank.get("role_observer"));
    }
  } else if (phase === "unexpected_transfer") {
    stimuli.push(transferArrow(plan), objectStim(plan.current_side, plan.belief_order));
    if (plan.belief_order === "first" && plan.belief_status === "true") stimuli.push(...blueAgent([0, 2.5]));
    else if (plan.belief_order === "second") stimuli.push(...blueAgent([plan.belief_status === "false" ? -6 : 2.8, 2.5]), ...purpleTarget([6.8, 2.5]));
  } else if (phase === "agent_return") {
    if (plan.belief_order === "first") stimuli.push(...blueAgent([0, 2.4]));
    else stimuli.push(...blueAgent([-1.7, 2.4]), ...purpleTarget([1.7, 2.4]));
  }
  return stimuli;
}

export function sessionSettings(settings: SettingsView, demo: boolean): SettingsView {
  const session = Object.assign(Object.create(Object.getPrototypeOf(settings)), settings) as SettingsView;
  if (demo) {
    session.practice_conditions = settings.demo_practice_conditions;
    session.conditions = (settings.demo_conditions as string[]).slice();
    session.total_blocks = 1;
    session.total_trials = session.trials_per_block = session.trial_per_block = session.conditions.length;
  }
  session.block_seed = Array.from({ length: session.total_blocks }, (_, i) => session.overall_seed + i + 1);
  session.run_mode = demo ? "demo" : "human";
  return session;
}

export function summarizeTrials(rows: ReducedTrialRow[], blockId?: string) {
  const scored = rows.filter((row) => row.is_practice === false && (!blockId || row.block_id === blockId));
  const accuracy = (subset: ReducedTrialRow[], field = "belief_correct") => subset.length ? subset.filter((row) => row[field] === true).length / subset.length : 0;
  const passed = scored.filter(row => row.controls_passed === true);
  const first = scored.filter((row) => row.belief_order === "first");
  const second = scored.filter((row) => row.belief_order === "second");
  const correctRts = scored.filter((row) => row.belief_correct === true && typeof row.belief_rt === "number").map((row) => Number(row.belief_rt));
  return {
    n_trials: scored.length,
    n_controls_passed: passed.length,
    conditional_accuracy: passed.length ? accuracy(passed) : null,
    conditional_display: passed.length ? (100 * accuracy(passed)).toFixed(1) + "%" : "—",
    belief_accuracy: accuracy(scored),
    qualified_accuracy: accuracy(scored, "qualified_belief_correct"),
    first_accuracy: accuracy(first),
    second_accuracy: accuracy(second),
    reality_accuracy: accuracy(scored, "reality_correct"),
    memory_accuracy: accuracy(scored, "memory_correct"),
    mean_correct_rt_ms: correctRts.length ? 1000 * correctRts.reduce((sum, value) => sum + value, 0) / correctRts.length : 0,
    timeouts: scored.filter((row) => row.belief_timed_out === true).length
  };
}
