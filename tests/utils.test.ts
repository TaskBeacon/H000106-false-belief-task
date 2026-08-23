import { describe, expect, it } from "vitest";

import { correctKey, resolveTrialPlan, summarizeTrials } from "../src/utils";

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
