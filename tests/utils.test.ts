import { describe, expect, it } from "vitest";

import { sessionSettings, correctKey, resolveTrialPlan, summarizeTrials } from "../src/utils";

describe("false-belief web alignment helpers", () => {
  it("resolves first-order false belief after an unexpected transfer", () => {
    const plan = resolveTrialPlan("first_false_left");
    expect(plan.current_side).toBe("right");
    expect(plan.belief_side).toBe("left");
    expect(correctKey(plan, "belief", "f", "j")).toBe("f");
    expect(correctKey(plan, "reality", "f", "j")).toBe("j");
    expect(correctKey(plan, "memory", "f", "j")).toBe("f");
  });

  it("resolves second-order true-belief controls to the current location", () => {
    const plan = resolveTrialPlan("second_true_right");
    expect(plan.current_side).toBe("left");
    expect(plan.belief_side).toBe("left");
    expect(correctKey(plan, "belief", "f", "j")).toBe("f");
  });

  it("excludes practice rows and reports control-qualified accuracy", () => {
    const summary = summarizeTrials([
      { is_practice: true, block_id: "practice", belief_correct: false },
      {
        is_practice: false,
        block_id: "block_1",
        belief_order: "first",
        belief_correct: true,
        qualified_belief_correct: true,
        reality_correct: true,
        memory_correct: true,
        belief_rt: 0.8,
        belief_timed_out: false
      },
      {
        is_practice: false,
        block_id: "block_1",
        belief_order: "second",
        belief_correct: true,
        qualified_belief_correct: false,
        reality_correct: false,
        memory_correct: true,
        belief_rt: 1.2,
        belief_timed_out: false
      }
    ] as any);

    expect(summary.n_trials).toBe(2);
    expect(summary.belief_accuracy).toBe(1);
    expect(summary.qualified_accuracy).toBe(0.5);
    expect(summary.first_accuracy).toBe(1);
    expect(summary.second_accuracy).toBe(1);
    expect(summary.reality_accuracy).toBe(0.5);
    expect(summary.memory_accuracy).toBe(1);
    expect(summary.mean_correct_rt_ms).toBe(1000);
  });

  it("rejects unsupported condition labels", () => {
    expect(() => resolveTrialPlan("first_false_middle")).toThrow(/Unsupported false-belief condition/);
  });
});

it("separates conditional accuracy from joint accuracy and handles an empty denominator", () => {
  const failed = { is_practice: false, controls_passed: false, belief_correct: true, qualified_belief_correct: false };
  const passed = { ...failed, controls_passed: true, qualified_belief_correct: true };
  const result = summarizeTrials([failed, passed, { ...passed, is_practice: true }] as any);
  expect(result.qualified_accuracy).toBe(0.5);
  expect(result.conditional_accuracy).toBe(1);
  expect(result.n_controls_passed).toBe(1);
  expect(summarizeTrials([failed] as any).conditional_accuracy).toBeNull();
  expect(summarizeTrials([failed] as any).conditional_display).toBe("—");
});

it("isolates preview schedule and block seeds", () => {
  const base = {
    total_blocks: 2, total_trials: 32, overall_seed: 100, trial_per_block: 16,
    demo_conditions: ["first_false_right", "second_false_left", "first_true_left", "second_true_right"],
    demo_practice_conditions: ["first_false_left", "second_true_left"]
  } as any;
  const demo = sessionSettings(base, true);
  const human = sessionSettings(base, false);
  expect(demo.total_trials).toBe(4);
  expect(demo.practice_conditions).toHaveLength(2);
  expect(demo.run_mode).toBe("demo");
  expect(human.total_trials).toBe(32);
  expect(human.block_seed).toEqual([101, 102]);
  expect(human.run_mode).toBe("human");
  expect(base.block_seed).toBeUndefined();
});

it("checks every order/status/side combination", () => {
  for (const order of ["first", "second"]) for (const status of ["true", "false"]) {
    for (const side of ["left", "right"]) {
      const plan = resolveTrialPlan([order, status, side].join("_"));
      const initial = side === "left" ? "f" : "j";
      const current = initial === "f" ? "j" : "f";
      expect(correctKey(plan, "belief", "f", "j")).toBe(status === "false" ? initial : current);
      expect(correctKey(plan, "memory", "f", "j")).toBe(initial);
      expect(correctKey(plan, "reality", "f", "j")).toBe(current);
    }
  }
});
