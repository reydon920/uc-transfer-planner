import test from "node:test";
import assert from "node:assert/strict";
import { evaluateCsu, evaluateCalgetc, goldenFour, csuCredit, gpa, CSU_RULES } from "../src/rules.js";
import { EXAMPLE_PLAN } from "../src/example.js";

const course = (over) => ({ code: "X 1", title: "", units: 3, system: "semester", status: "completed", transferable: "yes",
  csuTransferable: "yes", grade: "A", areas: [], csuAreas: [], term: "", ...over });
const golden = (grade = "B") => ["1A", "1B", "1C", "2"].map((a) => course({ code: a, csuAreas: [a], grade }));

test("CSU minimums match calstate.edu's upper-division transfer page", () => {
  assert.equal(CSU_RULES.unitsNeeded, 60);
  assert.equal(CSU_RULES.geUnitsNeeded, 30);
  assert.equal(CSU_RULES.minGpa, 2.0);
  assert.deepEqual(CSU_RULES.goldenFour.map(([area]) => area), ["1A", "1B", "1C", "2"]);
});

test("CSU credit uses its own transferability answer, not UC's", () => {
  assert.equal(csuCredit(course({ transferable: "no" })), 3);
  assert.equal(csuCredit(course({ csuTransferable: "unknown" })), 0);
  assert.equal(csuCredit(course({ grade: "W" })), 0);
  assert.equal(csuCredit(course({ units: 6, system: "quarter" })), 4);
});

test("the four required areas take C- or better and one course each", () => {
  assert.deepEqual(goldenFour({ courses: golden("C-") }).missing, []);
  assert.deepEqual(goldenFour({ courses: golden("D+") }).missing, ["1A", "1B", "1C", "2"]);
  // A course tagged for two areas fills only one of them.
  const both = goldenFour({ courses: [course({ code: "COMM", csuAreas: ["1A", "1C"] })] });
  assert.equal(both.missing.length, 3);
  // Planned courses fill a slot as pending, not done.
  const planned = goldenFour({ courses: [course({ csuAreas: ["2"], status: "planned", grade: "" })] }).slots.find((s) => s.area === "2");
  assert.equal(planned.done, false);
  assert.ok(planned.course);
});

test("a Pass in a required area is flagged, not counted", () => {
  const r = evaluateCsu({ courses: [course({ csuAreas: ["1C"], grade: "P" })] });
  assert.ok(r.goldenFour.find((s) => s.area === "1C").course === null);
  assert.ok(r.warnings.some((w) => w.includes("Pass grade")));
});

test("eligibility needs 60 units, 30 of them general education, the four areas and a 2.0 GPA", () => {
  const ge = Array.from({ length: 6 }, (_, i) => course({ code: `GE ${i}`, csuAreas: ["GE"] }));
  const electives = Array.from({ length: 10 }, (_, i) => course({ code: `EL ${i}` }));
  const r = evaluateCsu({ courses: [...golden(), ...ge, ...electives] });
  assert.equal(r.units.projected, 60);
  assert.equal(r.ge.projected, 30);
  assert.equal(r.ready, true);
  // B in the four areas and D everywhere else: (12 x 3.0 + 48 x 1.0) / 60 = 1.4.
  const lowPlan = { courses: [...golden(), ...[...ge, ...electives].map((c) => ({ ...c, grade: "D" }))] };
  assert.equal(gpa(lowPlan, "csuTransferable").value, 1.4);
  assert.equal(evaluateCsu(lowPlan).ready, false);
  const short = evaluateCsu({ courses: [...golden(), ...electives] });
  assert.equal(short.ready, false);
  assert.ok(short.warnings.some((w) => w.includes("general education")));
});

test("AP exams are named as not yet counted toward CSU", () => {
  assert.ok(evaluateCsu({ courses: [], ap: [{ exam: "Calculus AB", score: 4 }] }).warnings.some((w) => w.startsWith("AP exams aren't counted")));
});

test("the example student has all four CSU areas planned or done", () => {
  const r = evaluateCsu(EXAMPLE_PLAN);
  assert.ok(r.goldenFour.every((s) => s.course));
  assert.equal(r.goldenFour.find((s) => s.area === "1C").done, false); // public speaking is still in progress
});

test("a C- meets the CSU's required area but not the matching Cal-GETC area", () => {
  const plan = { courses: [course({ csuAreas: ["1A"], calgetcArea: "1A", grade: "C-" })] };
  assert.equal(goldenFour(plan).slots.find((s) => s.area === "1A").done, true);
  assert.equal(evaluateCalgetc(plan).requirements.find((r) => r.area === "1A").status, "missing");
});

test("the example student's CSU areas are planned while Cal-GETC still shows science, arts and ethnic studies missing", () => {
  assert.deepEqual(evaluateCalgetc(EXAMPLE_PLAN).missing, ["3A", "5A", "5B", "5C", "5", "6"]);
});
