import test from "node:test";
import assert from "node:assert/strict";
import { evaluate, apCredit, semesterUnits, sevenCourse, gpa, courseCredit } from "../src/rules.js";
import { AP_EXAMS } from "../src/ap-chart.js";

const course = (over) => ({ code: "X 1", title: "", units: 3, system: "semester", status: "completed", transferable: "yes", grade: "A", areas: [], term: "", ...over });

test("quarter units convert to semester units at 2/3", () => {
  assert.equal(semesterUnits(4, "quarter"), 4 * 2 / 3);
  assert.equal(semesterUnits(3, "semester"), 3);
  assert.equal(courseCredit(course({ units: 5, system: "quarter" })), 5 * 2 / 3);
});

test("courses that are not transferable, failed or withdrawn add nothing", () => {
  assert.equal(courseCredit(course({ transferable: "no" })), 0);
  assert.equal(courseCredit(course({ transferable: "unknown" })), 0);
  assert.equal(courseCredit(course({ grade: "F" })), 0);
  assert.equal(courseCredit(course({ grade: "W" })), 0);
  assert.equal(courseCredit(course({ grade: "NP" })), 0);
});

test("AP chart values match UC's published figures", () => {
  const by = Object.fromEntries(AP_EXAMS.map((x) => [x.exam, x]));
  assert.equal(by["Calculus AB"].semester, 2.6);
  assert.equal(by["Calculus BC"].semester, 5.3);
  assert.equal(by["Physics 1"].semester, 5.3);
  assert.equal(by["Precalculus"].semester, 0);
  assert.equal(by["Statistics"].quarter, 4);
  assert.deepEqual(by["English Literature and Composition"].areas, ["E", "H"]);
});

test("AP scores below 3 and Precalculus earn no units", () => {
  const r = apCredit([{ exam: "Biology", score: 2 }, { exam: "Precalculus", score: 5 }]);
  assert.equal(r.units, 0);
});

test("Calculus AB + BC share a 5.3 semester-unit maximum", () => {
  assert.equal(apCredit([{ exam: "Calculus BC", score: 4 }, { exam: "Calculus AB", score: 5 }]).units, 5.3);
  assert.equal(apCredit([{ exam: "Calculus AB", score: 4 }]).units, 2.6);
});

test("physics exams share one maximum and duplicates count once", () => {
  assert.equal(apCredit([{ exam: "Physics 1", score: 3 }, { exam: "Physics 2", score: 4 }]).units, 5.3);
  assert.equal(apCredit([{ exam: "Biology", score: 4 }, { exam: "biology", score: 5 }]).units, 5.3);
});

test("an unknown exam name is flagged, not guessed", () => {
  const r = apCredit([{ exam: "Underwater Basket Weaving", score: 5 }]);
  assert.equal(r.units, 0);
  assert.match(r.rows[0].note, /Not on UC's AP chart/);
});

test("only one English composition course can come from AP", () => {
  const p = sevenCourse({ courses: [], ap: [{ exam: "English Language and Composition", score: 4 }, { exam: "English Literature and Composition", score: 5 }] });
  assert.equal(p.english.length, 1);
  assert.ok(p.missing.some((m) => /English/.test(m) && /AP/.test(m)));
});

test("seven-course pattern completes with 2 English, 1 math and 4 breadth in two areas", () => {
  const plan = { courses: [
    course({ code: "ENGL C1000", areas: ["E"] }), course({ code: "ENGL C1001", areas: ["E"], status: "planned", grade: "" }),
    course({ code: "STAT C1000", areas: ["M"] }),
    course({ code: "ECON 1", areas: ["B"] }), course({ code: "ECON 2", areas: ["B"] }), course({ code: "PSY 1", areas: ["B"] }), course({ code: "PHIL 1", areas: ["H"] }),
  ], ap: [] };
  const p = sevenCourse(plan);
  assert.equal(p.complete, true);
  assert.equal(p.completeWithFinishedWork, false); // one English course is still planned
});

test("four breadth courses all in one area need a second area", () => {
  const plan = { courses: [1, 2, 3, 4].map((i) => course({ code: `ECON ${i}`, areas: ["B"] })), ap: [] };
  const p = sevenCourse(plan);
  assert.equal(p.breadth.length, 4);
  assert.ok(p.missing.some((m) => /second area/.test(m)));
  const fixed = sevenCourse({ ...plan, courses: [...plan.courses, course({ code: "BIO 1", areas: ["S"] })] });
  assert.deepEqual(new Set(fixed.areasCovered), new Set(["B", "S"]));
  assert.ok(!fixed.missing.some((m) => /second area/.test(m)));
});

test("a multi-area exam is used for one area only and spreads the breadth", () => {
  const plan = { courses: [1, 2, 3].map((i) => course({ code: `PSY ${i}`, areas: ["B"] })), ap: [{ exam: "United States History", score: 4 }] };
  const p = sevenCourse(plan);
  assert.equal(p.breadth.length, 4);
  assert.deepEqual(new Set(p.areasCovered), new Set(["B", "H"]));
});

test("pattern courses need 3 semester or 4 quarter units and a C or better", () => {
  const p = sevenCourse({ courses: [
    course({ code: "MATH A", areas: ["M"], units: 2 }),
    course({ code: "MATH B", areas: ["M"], grade: "C-" }),
    course({ code: "MATH C", areas: ["M"], units: 4, system: "quarter" }),
  ], ap: [] });
  assert.equal(p.math[0].label, "MATH C");
});

test("GPA uses completed transferable letter grades weighted by units", () => {
  const g = gpa({ courses: [course({ grade: "A", units: 4 }), course({ grade: "B", units: 2 }), course({ grade: "P" }), course({ grade: "A", transferable: "no" })] });
  assert.equal(g.value, Math.round(((4 * 4 + 3 * 2) / 6) * 1000) / 1000);
  assert.equal(g.units, 6);
});

test("evaluate totals units by status and reports the gap", () => {
  const plan = { courses: [
    course({ units: 30 }), course({ units: 6, status: "in_progress", grade: "" }),
    course({ units: 9, system: "quarter", status: "planned", grade: "", term: "Spring 2027" }),
    course({ units: 5, transferable: "unknown", status: "planned", grade: "", term: "Spring 2027" }),
  ], ap: [{ exam: "Calculus AB", score: 4 }, { exam: "Physics 1", score: 3 }] };
  const r = evaluate(plan);
  assert.equal(r.units.completed, 30);
  assert.equal(r.units.ap, 7.9);
  assert.equal(r.units.secured, 37.9);
  assert.equal(r.units.projected, 49.9);
  assert.equal(r.units.needed, 10.1);
  assert.equal(r.units.unknown, 5);
  const spring = r.byTerm.find((t) => t.term === "Spring 2027");
  assert.equal(spring.units, 6);
  assert.equal(spring.unconfirmed, 1);
  assert.equal(r.ready, false);
});

test("pass/no pass units over 14 and lower-division units over 70 are flagged", () => {
  const r = evaluate({ courses: [course({ units: 15, grade: "P" }), course({ units: 60 }), course({ units: 6, level: "upper" })], ap: [] });
  assert.ok(r.warnings.some((w) => /Pass\/No Pass/.test(w)));
  assert.ok(r.warnings.some((w) => /70/.test(w)));
  assert.equal(r.lowerDivision.units, 75);
});

test("nonresidents are held to the 2.8 GPA minimum", () => {
  const plan = { courses: [course({ grade: "B-", units: 60, areas: [] })], ap: [] };
  assert.ok(evaluate(plan, { resident: false }).warnings.some((w) => /2\.8/.test(w)));
  assert.ok(evaluate(plan, { resident: true }).warnings.every((w) => !/below the/.test(w)));
});

test("the example plan evaluates without errors and shows the gap honestly", async () => {
  const { EXAMPLE_PLAN } = await import("../src/example.js");
  const r = evaluate(EXAMPLE_PLAN);
  assert.equal(r.units.ap, 7.9); // Calculus AB 2.6 + Physics 1 5.3; Precalculus 0
  assert.ok(r.units.unknown > 0);
  assert.equal(r.pattern.english.length, 2);
  assert.ok(r.units.projected < 60);
});

test("a completed course with no grade entered still counts toward the pattern", () => {
  const p = sevenCourse({ courses: [course({ code: "HUMI 1", areas: ["H"], grade: "", units: 4, system: "quarter" })], ap: [] });
  assert.equal(p.breadth.length, 1);
  assert.equal(gpa({ courses: [course({ grade: "" })] }).value, null);
});
