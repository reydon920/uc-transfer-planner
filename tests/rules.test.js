import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { evaluate, evaluateCsu, evaluateCalgetc, areaUnits, apCredit, semesterUnits, sevenCourse, gpa, courseCredit, CALGETC_RULES } from "../src/rules.js";
import { AP_EXAMS } from "../src/ap-chart.js";
import { sanitize } from "../src/plan.js";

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

// ---------------------------------------------------------------- Cal-GETC

const getc = (area, over = {}) => course({ id: over.code || area, code: `C ${area}`, csuTransferable: "yes", csuAreas: [], calgetcArea: area, ...over });
/** Coursework that fills every requirement: 11 courses, 34 semester units. */
const fullGetc = () => [
  ...["1A", "1B", "1C", "2", "3A", "3B"].map((a) => getc(a)),
  getc("4", { code: "ECON 1", calgetcDiscipline: "Economics" }), getc("4", { code: "PSYC 1", calgetcDiscipline: "Psychology" }),
  getc("5A", { code: "GEOL 1" }), getc("5B", { code: "BIO 1" }), getc("5C", { code: "BIO 1L", units: 1, calgetcLecture: "BIO 1" }),
  getc("6", { code: "ETHN 1" }),
];
const statusOf = (courses, area) => evaluateCalgetc({ courses }).requirements.find((r) => r.area === area).status;
const notesOf = (courses, area) => evaluateCalgetc({ courses }).requirements.find((r) => r.area === area).notes.join(" ");
/** The full plan with one course replaced (or dropped, when `over` is null). */
const swap = (code, over) => fullGetc().flatMap((c) => (c.code !== code ? [c] : over ? [{ ...c, ...over }] : []));

test("Cal-GETC areas and minimums match the ICAS standards, version 1.4", () => {
  assert.deepEqual(CALGETC_RULES.areas.map(([a]) => a), ["1A", "1B", "1C", "2", "3A", "3B", "4", "5A", "5B", "5C", "6"]);
  assert.deepEqual(CALGETC_RULES.courseUnits, { semester: 3, quarter: 4 });
  assert.deepEqual(CALGETC_RULES.area4Units, { semester: 6, quarter: 8 });
  assert.deepEqual(CALGETC_RULES.area5Units, { semester: 7, quarter: 9 });
  assert.equal(fullGetc().reduce((s, c) => s + c.units, 0), 34); // the standards' own total
});

test("a plan covering every Cal-GETC requirement is complete, and Area 6 follows its one course", () => {
  const full = evaluateCalgetc({ courses: fullGetc() });
  assert.ok(full.requirements.every((r) => r.status === "completed"));
  assert.equal(full.complete, true);
  assert.deepEqual(full.requirements.find((r) => r.area === "6").courses.map((c) => c.label), ["ETHN 1"]);

  const without = evaluateCalgetc({ courses: swap("ETHN 1", null) });
  assert.deepEqual(without.missing, ["6"]);
  assert.equal(without.complete, false);

  const planned = evaluateCalgetc({ courses: swap("ETHN 1", { status: "planned", grade: "" }) });
  assert.deepEqual(planned.counts, { completed: 11, projected: 1, review: 0, missing: 0 });
  assert.equal(planned.requirements.find((r) => r.area === "6").status, "projected");
  assert.equal(planned.complete, false);
});

test("Cal-GETC needs a C: C counts, C- leaves the area open, a Pass goes to review", () => {
  assert.equal(statusOf([getc("3A", { grade: "C" })], "3A"), "completed");
  for (const grade of ["C-", "D", "F", "NP", "W"]) assert.equal(statusOf([getc("3A", { grade })], "3A"), "missing", grade);
  assert.match(notesOf([getc("3A", { grade: "C-" })], "3A"), /C or better/);
  assert.equal(statusOf([getc("3A", { grade: "P" })], "3A"), "review");
  assert.match(notesOf([getc("3A", { grade: "P" })], "3A"), /Pass/);
  // Finished but ungraded work is not complete yet.
  assert.equal(statusOf([getc("3A", { grade: "" })], "3A"), "projected");
  // A letter-graded course is used ahead of a Pass, whichever comes first.
  assert.equal(statusOf([getc("3A", { grade: "P" }), getc("3A", { code: "ART 2" })], "3A"), "completed");
});

test("Area 4 needs two courses from different disciplines", () => {
  const econ = getc("4", { code: "ECON 1", calgetcDiscipline: "Economics" });
  const same = [econ, getc("4", { code: "ECON 2", calgetcDiscipline: " economics " })];
  assert.equal(statusOf(same, "4"), "missing");
  assert.match(notesOf(same, "4"), /second discipline/);
  assert.equal(statusOf([econ], "4"), "missing");
  // One 3-semester-unit course and one 4-quarter-unit course: 8.5 quarter units, the standards' own example.
  const mixed = [econ, getc("4", { code: "PSYC 1", units: 4, system: "quarter", calgetcDiscipline: "Psychology" })];
  assert.equal(statusOf(mixed, "4"), "completed");
  assert.deepEqual(areaUnits(mixed, CALGETC_RULES.area4Units), { units: 8.5, system: "quarter", needed: 8, met: true });
  assert.equal(statusOf([...same, getc("4", { code: "PSYC 1", calgetcDiscipline: "Psychology", status: "planned", grade: "" })], "4"), "projected");
  const blank = [econ, getc("4", { code: "SOC 1" })];
  assert.equal(statusOf(blank, "4"), "missing");
  assert.match(notesOf(blank, "4"), /Add the discipline for SOC 1/);
});

test("a stand-alone lab fills 5C only when linked to a lecture the plan uses", () => {
  assert.equal(statusOf(fullGetc(), "5C"), "completed");
  assert.equal(statusOf(swap("BIO 1L", { calgetcLecture: "" }), "5C"), "missing");
  assert.equal(statusOf(swap("BIO 1L", { calgetcLecture: "ECON 1" }), "5C"), "missing"); // not a science lecture
  assert.equal(statusOf(swap("BIO 1L", { calgetcLecture: "removed" }), "5C"), "missing");
  assert.equal(statusOf(swap("BIO 1", { grade: "C-" }), "5C"), "missing"); // its lecture can't be used
  assert.equal(statusOf(swap("BIO 1", { status: "planned", grade: "" }), "5C"), "projected"); // a lab is only as done as its lecture
  // Between two biology lectures, the plan uses the one its lab belongs to.
  const two = evaluateCalgetc({ courses: [getc("5B", { code: "BIO 9" }), ...fullGetc()] });
  assert.equal(two.requirements.find((r) => r.area === "5B").courses[0].label, "BIO 1");
  assert.equal(two.complete, true);
});

test("a lecture that includes a lab fills 5C, and Area 5 still needs 7 semester or 9 quarter units", () => {
  const science = (a, b) => [getc("5A", { calgetcLab: true, ...a }), getc("5B", b)];
  assert.equal(statusOf(science({}, { units: 4 }), "5C"), "completed");
  assert.equal(statusOf(science({}, { units: 4 }), "5"), "completed");
  // 3 + 3 semester units would be 9 quarter units, but units convert only when a plan mixes both systems.
  assert.equal(statusOf(science({}, {}), "5"), "missing");
  assert.match(notesOf(science({}, {}), "5"), /6 of 7 semester units/);
  const quarter = { system: "quarter" };
  assert.equal(statusOf(science({ ...quarter, units: 5 }, { ...quarter, units: 4 }), "5"), "completed");
  assert.equal(statusOf(science({ ...quarter, units: 4 }, { ...quarter, units: 4 }), "5"), "missing");
  assert.equal(statusOf(science({}, { ...quarter, units: 4 }), "5"), "missing"); // 4.5 + 4 = 8.5 quarter units
  assert.equal(statusOf(science({}, { ...quarter, units: 5 }), "5"), "completed"); // 4.5 + 5 = 9.5
  assert.equal(statusOf([...science({}, {}), getc("5B", { code: "BIO 2" })], "5"), "review"); // an extra course makes up the units
});

test("small courses, sequences, transferability and upper-division work are not counted as complete", () => {
  assert.equal(statusOf([getc("3A", { units: 2 })], "3A"), "missing");
  assert.equal(statusOf([getc("3A", { units: 3, system: "quarter" })], "3A"), "missing");
  const half = (code, area, over) => getc(area, { code, units: 3, system: "quarter", ...over });
  assert.equal(statusOf([half("ENGL 101", "1A")], "1A"), "missing");
  assert.equal(statusOf([half("ENGL 101", "1A"), half("ENGL 102", "1A")], "1A"), "review");
  assert.equal(statusOf([half("ENGL 101", "1A"), half("ENGL 102", "1A", { grade: "C-" })], "1A"), "missing");
  assert.equal(statusOf([half("HIST 1", "3B"), half("HIST 2", "3B")], "3B"), "missing"); // only English and math allow this
  assert.equal(statusOf([getc("3A", { csuTransferable: "no" })], "3A"), "missing");
  assert.equal(statusOf([getc("3A", { csuTransferable: "unknown" })], "3A"), "review");
  assert.equal(statusOf([getc("3A", { level: "upper" })], "3A"), "review");
});

test("exam credit is sent to a counselor, never counted toward Cal-GETC", () => {
  const r = evaluateCalgetc({ courses: [], ap: [{ exam: "Biology", score: 5 }] });
  assert.equal(r.counts.missing, r.requirements.length);
  assert.ok(r.warnings.some((w) => /Exam credit.*counselor/.test(w)));
});

test("a plan exported from 0.2.0 keeps its totals and starts with blank Cal-GETC fields", () => {
  const old = JSON.parse(readFileSync(new URL("./fixtures/plan-0.2.0.json", import.meta.url), "utf8"));
  assert.ok(old.courses.some((c) => c.csuAreas.includes("1A")) && old.courses.every((c) => !("calgetcArea" in c)));
  const plan = sanitize(old);
  // The totals version 0.2.0 showed for this file.
  const uc = evaluate(plan), csu = evaluateCsu(plan);
  assert.deepEqual([uc.units.completed, uc.units.ap, uc.units.projected, uc.gpa.value], [21.67, 7.9, 45.24, 3.677]);
  assert.deepEqual([csu.units.projected, csu.ge.projected, csu.goldenFour.every((s) => s.course)], [37.33, 29.33, true]);
  for (const c of plan.courses) {
    assert.deepEqual([c.calgetcArea, c.calgetcDiscipline, c.calgetcLab, c.calgetcLecture], ["", "", false, ""]);
  }
  assert.equal(evaluateCalgetc(plan).counts.missing, 12);
});

test("Cal-GETC areas, disciplines and lab links survive saving, export and import", () => {
  const plan = sanitize({ courses: [...fullGetc(), getc("5A", { code: "CHEM 1", calgetcLab: true })] });
  const back = sanitize(JSON.parse(JSON.stringify(plan, null, 2)));
  assert.deepEqual(back, plan);
  const by = Object.fromEntries(back.courses.map((c) => [c.code, c]));
  assert.equal(by["ECON 1"].calgetcDiscipline, "Economics");
  assert.equal(by["BIO 1L"].calgetcLecture, "BIO 1");
  assert.equal(by["CHEM 1"].calgetcLab, true);
  assert.equal(evaluateCalgetc(back).complete, true);
  // Untrusted values are dropped, and details that don't belong to the area are cleared.
  const [odd, moved] = sanitize({ courses: [{ calgetcArea: "7Z", calgetcLab: "yes" }, { calgetcArea: "3A", calgetcDiscipline: "History", calgetcLecture: "x", calgetcLab: true }] }).courses;
  assert.deepEqual([odd.calgetcArea, odd.calgetcLab], ["", false]);
  assert.deepEqual([moved.calgetcArea, moved.calgetcDiscipline, moved.calgetcLecture, moved.calgetcLab], ["3A", "", "", false]);
});
