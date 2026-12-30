// UC junior-transfer, CSU upper-division transfer and Cal-GETC rules used by the planner. Every limit below is a
// published rule; sources are listed in RULES, CSU_RULES and CALGETC_RULES.
// The planner estimates. UC evaluates official transcripts, and each campus can apply its own course credit.
import { AP_EXAMS, AP_GROUP_MAX, AP_MIN_SCORE, findExam } from "./ap-chart.js";

export const RULES = {
  unitsNeeded: 60, // semester units (90 quarter) of UC-transferable credit by the end of spring before fall entry
  minGpaResident: 2.4,
  minGpaNonresident: 2.8,
  passNoPassLimit: 14, // semester units of P/NP that may count toward the 60
  lowerDivisionCap: 70, // UC limit on lower-division course credit; AP/IB/A-Level units are not included
  minPatternUnits: { semester: 3, quarter: 4 },
  sources: [
    "https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/preparing-to-transfer/basic-requirements.html",
    "https://admission.universityofcalifornia.edu/counselors/preparing-transfer-students/transfer-requirements.html",
    "https://admission.universityofcalifornia.edu/admission-requirements/ap-exam-credits/ap-credits/",
  ],
};

export const AREA_NAMES = {
  E: "English composition",
  M: "Math (quantitative reasoning)",
  H: "Arts and humanities",
  B: "Social and behavioral sciences",
  S: "Physical and biological sciences",
};

const GRADE_POINTS = { "A+": 4, A: 4, "A-": 3.7, "B+": 3.3, B: 3, "B-": 2.7, "C+": 2.3, C: 2, "C-": 1.7, "D+": 1.3, D: 1, "D-": 0.7, F: 0 };
const PATTERN_OK = new Set(["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "P"]);
const NO_CREDIT = new Set(["F", "NP", "W", "I"]);

const round = (n) => Math.round(n * 100) / 100;
const one = (n) => String(Math.round(n * 10) / 10);

export function semesterUnits(units, system) {
  const n = Number(units) || 0;
  return system === "quarter" ? (n * 2) / 3 : n;
}

function normGrade(g) {
  return String(g || "").trim().toUpperCase();
}

/** Units a course adds toward the 60 (0 when not transferable, failed or withdrawn). */
export function courseCredit(c) {
  if (c.transferable !== "yes") return 0;
  if (NO_CREDIT.has(normGrade(c.grade))) return 0;
  return semesterUnits(c.units, c.system);
}

/** AP units after UC's shared maximums (e.g. Calculus AB + BC together give at most 5.3 semester units). */
export function apCredit(apList) {
  const rows = [];
  const usedByGroup = {};
  const seen = new Set();
  for (const a of apList || []) {
    const exam = findExam(a.exam);
    const score = Number(a.score);
    if (!exam) {
      rows.push({ exam: a.exam, score, units: 0, note: "Not on UC's AP chart" });
      continue;
    }
    if (!(score >= AP_MIN_SCORE)) {
      rows.push({ exam: exam.exam, score, units: 0, note: "Score below 3 earns no UC credit" });
      continue;
    }
    if (seen.has(exam.exam)) {
      rows.push({ exam: exam.exam, score, units: 0, note: "Duplicate exam counted once" });
      continue;
    }
    seen.add(exam.exam);
    let units = exam.semester;
    let note = exam.semester === 0 ? "UC gives no credit for this exam" : "";
    if (exam.group) {
      const max = AP_GROUP_MAX[exam.group].semester;
      const used = usedByGroup[exam.group] || 0;
      units = Math.max(0, Math.min(units, max - used));
      usedByGroup[exam.group] = used + units;
      if (units < exam.semester) note = `Shares a ${max}-unit maximum with related exams`;
    }
    rows.push({ exam: exam.exam, score, units: round(units), areas: exam.areas, note });
  }
  return { rows, units: round(rows.reduce((s, r) => s + r.units, 0)) };
}

function patternItems(plan) {
  const items = [];
  for (const c of plan.courses || []) {
    const areas = (c.areas || []).filter((a) => AREA_NAMES[a]);
    if (!areas.length || c.transferable !== "yes") continue;
    const min = RULES.minPatternUnits[c.system === "quarter" ? "quarter" : "semester"];
    if ((Number(c.units) || 0) < min) continue;
    const grade = normGrade(c.grade);
    if (c.status === "completed" && grade && !PATTERN_OK.has(grade)) continue; // no grade entered yet is not a failing grade
    items.push({ label: [c.code, c.title].filter(Boolean).join(" ").trim() || "Course", areas, ap: false, done: c.status === "completed" });
  }
  for (const a of plan.ap || []) {
    const exam = findExam(a.exam);
    if (!exam || !exam.areas.length || !(Number(a.score) >= AP_MIN_SCORE)) continue;
    items.push({ label: `AP ${exam.exam}`, areas: exam.areas, ap: true, done: true });
  }
  // Finished work first, then courses with a single designation, so flexible items stay free for later slots.
  return items.map((it, i) => ({ ...it, order: i })).sort((x, y) => (y.done - x.done) || (x.areas.length - y.areas.length) || (x.order - y.order));
}

/** Allocates courses and AP exams to UC's seven-course pattern: 2 English, 1 math, 4 from at least two of H/B/S. */
export function sevenCourse(plan) {
  const pool = patternItems(plan);
  const take = (item, area) => {
    pool.splice(pool.indexOf(item), 1);
    return { label: item.label, area, done: item.done, ap: item.ap };
  };
  const english = [];
  for (const item of pool.filter((i) => i.areas.includes("E"))) {
    if (english.length === 2) break;
    if (item.ap && english.some((x) => x.ap)) continue; // only one English course may come from an AP score
    english.push(take(item, "E"));
  }
  const mathItem = pool.find((i) => i.areas.includes("M"));
  const math = mathItem ? [take(mathItem, "M")] : [];

  const breadthPool = pool.filter((i) => i.areas.some((a) => "HBS".includes(a)));
  let chosen = breadthPool.slice(0, 4);
  const areasOf = (list) => new Set(list.flatMap((i) => i.areas.filter((a) => "HBS".includes(a))));
  if (chosen.length === 4 && areasOf(chosen).size < 2) {
    const only = [...areasOf(chosen)][0];
    const other = breadthPool.slice(4).find((i) => i.areas.some((a) => "HBS".includes(a) && a !== only));
    if (other) chosen = [...chosen.slice(0, 3), other];
  }
  // Give each chosen item one area, spreading across areas when an item has several designations.
  const breadth = [];
  const used = new Set();
  const flexible = chosen.filter((i) => i.areas.filter((a) => "HBS".includes(a)).length > 1);
  for (const item of chosen.filter((i) => !flexible.includes(i))) {
    const area = item.areas.find((a) => "HBS".includes(a));
    used.add(area);
    breadth.push({ label: item.label, area, done: item.done, ap: item.ap });
  }
  for (const item of flexible) {
    const options = item.areas.filter((a) => "HBS".includes(a));
    const area = options.find((a) => !used.has(a)) || options[0];
    used.add(area);
    breadth.push({ label: item.label, area, done: item.done, ap: item.ap });
  }

  const missing = [];
  if (english.length < 2) {
    const apOnly = pool.some((i) => i.ap && i.areas.includes("E")) || english.some((x) => x.ap);
    missing.push(`${2 - english.length} more English composition course${english.length === 1 ? "" : "s"}` + (apOnly ? " (only one may come from AP)" : ""));
  }
  if (!math.length) missing.push("1 math course");
  if (breadth.length < 4) missing.push(`${4 - breadth.length} more course${4 - breadth.length === 1 ? "" : "s"} from arts and humanities, social and behavioral sciences, or physical and biological sciences`);
  else if (used.size < 2) missing.push("one of the four breadth courses must be in a second area");

  const all = [...english, ...math, ...breadth];
  return {
    english, math, breadth,
    areasCovered: [...used],
    complete: missing.length === 0,
    completeWithFinishedWork: missing.length === 0 && all.every((x) => x.done),
    missing,
  };
}

/** GPA over completed letter-graded courses that transfer (`key` picks UC's or CSU's transferability answer). */
export function gpa(plan, key = "transferable") {
  let points = 0, units = 0;
  for (const c of plan.courses || []) {
    const g = normGrade(c.grade);
    if (c[key] !== "yes" || c.status !== "completed" || !(g in GRADE_POINTS)) continue;
    const u = semesterUnits(c.units, c.system);
    points += GRADE_POINTS[g] * u;
    units += u;
  }
  return { value: units ? Math.round((points / units) * 1000) / 1000 : null, units: round(units) };
}

/** The whole picture: units by status, what is left, the seven-course pattern, GPA and rule warnings. */
export function evaluate(plan, { resident = true } = {}) {
  const courses = plan.courses || [];
  const sum = (filter) => round(courses.filter(filter).reduce((s, c) => s + courseCredit(c), 0));
  const completed = sum((c) => c.status === "completed");
  const inProgress = sum((c) => c.status === "in_progress");
  const planned = sum((c) => c.status === "planned");
  const ap = apCredit(plan.ap);
  const unknown = round(courses.filter((c) => c.transferable === "unknown" && !NO_CREDIT.has(normGrade(c.grade)))
    .reduce((s, c) => s + semesterUnits(c.units, c.system), 0));
  const secured = round(completed + ap.units);
  const projected = round(secured + inProgress + planned);
  const pnp = round(courses.filter((c) => normGrade(c.grade) === "P").reduce((s, c) => s + courseCredit(c), 0));
  const lowerDivision = round(courses.filter((c) => c.level !== "upper").reduce((s, c) => s + courseCredit(c), 0));

  const terms = {};
  for (const c of courses) {
    if (c.status === "completed") continue;
    const key = c.term || "No term set";
    terms[key] = terms[key] || { term: key, units: 0, courses: 0, unconfirmed: 0 };
    terms[key].courses += 1;
    if (c.transferable === "yes") terms[key].units = round(terms[key].units + courseCredit(c));
    else terms[key].unconfirmed += 1;
  }

  const pattern = sevenCourse(plan);
  const g = gpa(plan);
  const minGpa = resident ? RULES.minGpaResident : RULES.minGpaNonresident;
  const warnings = [];
  if (projected < RULES.unitsNeeded) warnings.push(`Your plan reaches ${one(projected)} of ${RULES.unitsNeeded} units. Add ${one(RULES.unitsNeeded - projected)} more transferable units.`);
  if (unknown > 0) warnings.push(`${one(unknown)} units are not confirmed as UC-transferable. Check each course on ASSIST before counting it.`);
  if (pnp > RULES.passNoPassLimit) warnings.push(`${one(pnp)} units are Pass/No Pass. Only ${RULES.passNoPassLimit} P/NP units can count toward the ${RULES.unitsNeeded}.`);
  if (lowerDivision > RULES.lowerDivisionCap) warnings.push(`${one(lowerDivision)} lower-division course units is more than UC's ${RULES.lowerDivisionCap}-unit limit; extra units won't add credit (AP units don't count toward this limit).`);
  if (g.value !== null && g.value < minGpa) warnings.push(`Transferable GPA ${g.value} is below the ${minGpa} minimum.`);
  if (!pattern.complete) warnings.push(`Seven-course pattern: still need ${pattern.missing.join("; ")}.`);
  const inProgressCount = courses.filter((c) => c.status !== "completed").length;

  return {
    units: { completed, inProgress, planned, ap: ap.units, unknown, secured, projected, needed: round(Math.max(0, RULES.unitsNeeded - projected)) },
    apRows: ap.rows,
    byTerm: Object.values(terms),
    pattern,
    gpa: { ...g, minimum: minGpa },
    pnp: { units: pnp, limit: RULES.passNoPassLimit },
    lowerDivision: { units: lowerDivision, cap: RULES.lowerDivisionCap },
    ready: projected >= RULES.unitsNeeded && pattern.complete && (g.value === null || g.value >= minGpa) && pnp <= RULES.passNoPassLimit,
    pendingCourses: inProgressCount,
    warnings,
  };
}

// ---------------------------------------------------------------- CSU upper-division transfer

// CSU's published minimums for upper-division transfer (calstate.edu, read December 2026). Campuses and impacted majors
// can ask for more; the planner checks only the systemwide minimums.
export const CSU_RULES = {
  unitsNeeded: 60, // semester units (90 quarter) of transferable college credit
  geUnitsNeeded: 30, // of those, semester units (45 quarter) at a level equivalent to general education courses
  minGpa: 2.0, // across all transferable college courses attempted
  // An ordered list: as object keys, "2" would sort ahead of "1A".
  goldenFour: [
    ["1A", "English Composition"],
    ["1B", "Critical Thinking and Composition"],
    ["1C", "Oral Communication"],
    ["2", "Mathematical Concepts and Quantitative Reasoning"],
  ],
  sources: [
    "https://www.calstate.edu/apply/transfer/Pages/upper-division-transfer.aspx",
    "https://www.calstate.edu/apply/transfer/Pages/External-Exam-Credit.aspx",
  ],
};

// The four required areas need "a grade of C- or better"; CSU's page says nothing about Pass grades there.
const GOLDEN_OK = new Set(["A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-"]);
const GOLDEN_AREAS = new Map(CSU_RULES.goldenFour);
export const CSU_AREAS = [...GOLDEN_AREAS.keys(), "GE"]; // GE: any other general education area

/** Units a course adds toward CSU's 60 (0 when not CSU-transferable, failed or withdrawn). */
export function csuCredit(c) {
  if (c.csuTransferable !== "yes") return 0;
  if (NO_CREDIT.has(normGrade(c.grade))) return 0;
  return semesterUnits(c.units, c.system);
}

/** One course for each of the four required areas; a course fills one area, finished work first. */
export function goldenFour(plan) {
  const candidates = (plan.courses || [])
    .filter((c) => c.csuTransferable === "yes" && (c.csuAreas || []).some((a) => GOLDEN_AREAS.has(a)))
    .map((c, order) => {
      const grade = normGrade(c.grade);
      const done = c.status === "completed" && GOLDEN_OK.has(grade);
      // A completed course with a grade below C- (or a Pass) cannot fill an area; one with no grade yet is pending.
      const usable = done || c.status !== "completed" || !grade;
      return { c, done, usable, pass: c.status === "completed" && grade === "P", order };
    });
  const used = new Set();
  const slots = CSU_RULES.goldenFour.map(([area, name]) => {
    const fits = candidates.filter((x) => x.usable && !used.has(x) && x.c.csuAreas.includes(area))
      .sort((x, y) => (y.done - x.done) || (x.c.csuAreas.length - y.c.csuAreas.length) || (x.order - y.order));
    const pick = fits[0];
    if (pick) used.add(pick);
    return { area, name, course: pick ? [pick.c.code, pick.c.title].filter(Boolean).join(" ") : null, done: !!pick?.done };
  });
  const passOnly = candidates.filter((x) => x.pass).flatMap((x) => x.c.csuAreas.filter((a) => GOLDEN_AREAS.has(a)));
  return { slots, missing: slots.filter((s) => !s.course).map((s) => s.area), passOnly: [...new Set(passOnly)] };
}

/** CSU upper-division eligibility: units, general education units, GPA and the four required areas. */
export function evaluateCsu(plan) {
  const courses = plan.courses || [];
  const sum = (filter) => round(courses.filter(filter).reduce((s, c) => s + csuCredit(c), 0));
  const isGe = (c) => (c.csuAreas || []).length > 0;
  const completed = sum((c) => c.status === "completed");
  const projected = sum(() => true);
  const geCompleted = sum((c) => isGe(c) && c.status === "completed");
  const geProjected = sum(isGe);
  const unknown = round(courses.filter((c) => c.csuTransferable === "unknown" && !NO_CREDIT.has(normGrade(c.grade)))
    .reduce((s, c) => s + semesterUnits(c.units, c.system), 0));
  const g = gpa(plan, "csuTransferable");
  const golden = goldenFour(plan);

  const warnings = [];
  if (projected < CSU_RULES.unitsNeeded) warnings.push(`Your plan reaches ${one(projected)} of ${CSU_RULES.unitsNeeded} CSU-transferable units. Add ${one(CSU_RULES.unitsNeeded - projected)} more.`);
  if (geProjected < CSU_RULES.geUnitsNeeded) warnings.push(`Your plan has ${one(geProjected)} general education units; CSU needs ${CSU_RULES.geUnitsNeeded} of the ${CSU_RULES.unitsNeeded}.`);
  if (unknown > 0) warnings.push(`${one(unknown)} units are not confirmed as CSU-transferable. Check each course on ASSIST.`);
  if (g.value !== null && g.value < CSU_RULES.minGpa) warnings.push(`CSU-transferable GPA ${g.value} is below the ${CSU_RULES.minGpa} minimum.`);
  if (golden.missing.length) warnings.push(`Still need a course in ${golden.missing.map((a) => `${a} ${GOLDEN_AREAS.get(a)}`).join(", ")} (C- or better).`);
  for (const area of golden.passOnly.filter((a) => golden.missing.includes(a))) {
    warnings.push(`Your ${area} course has a Pass grade. CSU asks for C- or better in this area and doesn't say a Pass counts; ask the campus.`);
  }
  if ((plan.ap || []).length) {
    warnings.push("AP exams aren't counted toward CSU here yet. CSU uses its own exam chart, which can also fill these areas.");
  }
  const pending = courses.filter((c) => c.status !== "completed" && c.csuTransferable === "yes").length;
  return {
    units: { completed, projected, needed: round(Math.max(0, CSU_RULES.unitsNeeded - projected)), unknown },
    ge: { completed: geCompleted, projected: geProjected, needed: CSU_RULES.geUnitsNeeded },
    gpa: { ...g, minimum: CSU_RULES.minGpa },
    goldenFour: golden.slots,
    ready: projected >= CSU_RULES.unitsNeeded && geProjected >= CSU_RULES.geUnitsNeeded && !golden.missing.length
      && (g.value === null || g.value >= CSU_RULES.minGpa),
    pendingCourses: pending,
    warnings,
  };
}

// ---------------------------------------------------------------- Cal-GETC coursework checklist

// Coursework rules from the ICAS Cal-GETC Standards, version 1.4 (2026); section numbers are in docs/DETAILS.md.
// Whether a course is approved for an area comes from ASSIST, so the student enters it. Exam credit isn't evaluated here.
export const CALGETC_RULES = {
  courseUnits: { semester: 3, quarter: 4 },
  labUnits: { semester: 1, quarter: 1 }, // a stand-alone lab (5C)
  area4Units: { semester: 6, quarter: 8 },
  area5Units: { semester: 7, quarter: 9 },
  // English composition and math courses this small can count only as part of an approved sequence of two or more.
  sequenceUnits: { semester: 2, quarter: 3 },
  sequenceAreas: ["1A", "2"],
  passLimit: { semester: 14, quarter: 21 },
  // An ordered list: as object keys, "2" would sort ahead of "1A".
  areas: [
    ["1A", "English Composition"],
    ["1B", "Critical Thinking and Composition"],
    ["1C", "Oral Communication"],
    ["2", "Mathematical Concepts and Quantitative Reasoning"],
    ["3A", "Arts"],
    ["3B", "Humanities"],
    ["4", "Social and Behavioral Sciences"],
    ["5A", "Physical Science"],
    ["5B", "Biological Science"],
    ["5C", "Laboratory"],
    ["6", "Ethnic Studies"],
  ],
  source: "https://icas-ca.org/wp-content/uploads/2026/07/Cal-GETC_Standards_1v4_Final_r.pdf",
};
export const CALGETC_AREAS = CALGETC_RULES.areas.map(([area]) => area);

const GETC_OK = new Set(["A+", "A", "A-", "B+", "B", "B-", "C+", "C"]);
const RANK = { missing: 0, review: 1, projected: 2, completed: 3 };
const weakest = (statuses) => statuses.reduce((a, b) => (RANK[b] < RANK[a] ? b : a));
const byRank = (x, y) => RANK[y.status] - RANK[x.status]; // sort() is stable, so ties keep the student's order
const systemOf = (c) => (c.system === "quarter" ? "quarter" : "semester");
const labelOf = (c) => [c.code, c.title].filter(Boolean).join(" ").trim() || "Course";
const nameOf = (c) => c.code || c.title || "This course";
const disciplineKey = (c) => String(c.calgetcDiscipline || "").toLowerCase().replace(/&/g, " and ").replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** Compares courses with an area's unit minimum. Units convert only when both systems are mixed, whichever way helps. */
export function areaUnits(courses, min) {
  const sum = (system) => courses.filter((c) => systemOf(c) === system).reduce((s, c) => s + (Number(c.units) || 0), 0);
  const semester = sum("semester"), quarter = sum("quarter");
  if (!quarter) return { units: round(semester), system: "semester", needed: min.semester, met: semester >= min.semester };
  if (!semester) return { units: round(quarter), system: "quarter", needed: min.quarter, met: quarter >= min.quarter };
  const asQuarter = round(quarter + semester * 1.5), asSemester = round(semester + (quarter * 2) / 3);
  if (asQuarter < min.quarter && asSemester >= min.semester) return { units: asSemester, system: "semester", needed: min.semester, met: true };
  return { units: asQuarter, system: "quarter", needed: min.quarter, met: asQuarter >= min.quarter };
}

/** What one course can do for its area: a status, or a `problem` that keeps it from counting. */
function getcCourse(c) {
  const grade = normGrade(c.grade), system = systemOf(c), area = c.calgetcArea, name = nameOf(c);
  const units = Number(c.units) || 0;
  const min = (area === "5C" ? CALGETC_RULES.labUnits : CALGETC_RULES.courseUnits)[system];
  const item = { c, area, status: "missing", notes: [], problem: "", short: false };
  if (c.transferable === "no" || c.csuTransferable === "no") {
    return { ...item, problem: `${name} is marked as not transferable. Cal-GETC courses must transfer to both UC and CSU.` };
  }
  if (grade && grade !== "P" && !GETC_OK.has(grade)) return { ...item, problem: `${name} has a grade of ${grade}. Cal-GETC needs a C or better.` };
  const notes = [];
  if (grade === "P") notes.push(`${name} has a Pass grade. It counts only if the college's policy says a Pass equals a C or better, and at most ${CALGETC_RULES.passLimit.semester} semester units of Pass work can count.`);
  if (c.transferable !== "yes" || c.csuTransferable !== "yes") notes.push(`Confirm on ASSIST that ${name} transfers to both UC and CSU.`);
  if (c.level === "upper") notes.push(`${name} is upper division, which counts only in limited cases.`);
  const status = notes.length ? "review" : c.status === "completed" && grade ? "completed" : "projected";
  if (c.status === "completed" && !grade) notes.push(`Add the grade for ${name}. It needs a C or better.`);
  if (units < min) {
    const short = CALGETC_RULES.sequenceAreas.includes(area) && units >= CALGETC_RULES.sequenceUnits[system];
    return { ...item, short, problem: `${name} has ${one(units)} ${system} unit${units === 1 ? "" : "s"}. Area ${area} needs at least ${min} ${system} unit${min === 1 ? "" : "s"}${short ? ", unless a counselor approves it as part of a sequence" : ""}.` };
  }
  return { ...item, status, notes };
}

const requirement = (area, name, status, items, notes) => ({
  area, name, status, notes: [...new Set(notes)],
  courses: items.map((x) => ({ id: x.c.id, label: labelOf(x.c), status: x.status, discipline: x.area === "4" ? x.c.calgetcDiscipline || "" : "" })),
});

function singleCourse(area, name, items) {
  const pick = items.filter((x) => !x.problem).sort(byRank)[0];
  if (pick) return requirement(area, name, pick.status, [pick], pick.notes);
  const sequence = items.filter((x) => x.short);
  if (sequence.length > 1) {
    return requirement(area, name, "review", sequence.map((x) => ({ ...x, status: "review" })),
      [`${sequence.map((x) => nameOf(x.c)).join(" and ")} are each too small to count alone. Ask a counselor if they are an approved sequence.`]);
  }
  return requirement(area, name, "missing", [], items.map((x) => x.problem));
}

/** Area 4 takes two courses from different disciplines: the best course from each, then the best two of those. */
function socialSciences(name, items) {
  const usable = items.filter((x) => !x.problem).sort(byRank);
  const known = usable.filter((x) => disciplineKey(x.c));
  const picks = known.filter((x, i) => known.findIndex((y) => disciplineKey(y.c) === disciplineKey(x.c)) === i).slice(0, 2);
  if (picks.length === 2 && areaUnits(picks.map((x) => x.c), CALGETC_RULES.area4Units).met) {
    return requirement("4", name, weakest(picks.map((x) => x.status)), picks, picks.flatMap((x) => x.notes));
  }
  const notes = usable.filter((x) => !known.includes(x)).map((x) => `Add the discipline for ${nameOf(x.c)}.`);
  if (known.length > 1) notes.push(`Your Area 4 courses are all in ${picks[0].c.calgetcDiscipline.trim()}. Add one from a second discipline, or ask a counselor if they are an approved interdisciplinary sequence.`);
  else if (known.length === 1) notes.push("Add one more course from a second discipline.");
  return requirement("4", name, "missing", picks, [...notes, ...picks.flatMap((x) => x.notes), ...items.map((x) => x.problem).filter(Boolean)]);
}

/** Area 5 is decided together, because the lab has to belong to one of the two lectures the plan uses. */
function sciences(names, items) {
  const usable = items.filter((x) => !x.problem);
  const physical = usable.filter((x) => x.area === "5A"), biological = usable.filter((x) => x.area === "5B");
  const standAlone = usable.filter((x) => x.area === "5C");
  const labsFor = new Map([...physical, ...biological].map((x) => [x, standAlone.filter((l) => x.c.id && l.c.calgetcLecture === x.c.id)]));

  const evaluatePair = (a, b) => {
    const lectures = [a, b].filter(Boolean);
    const linked = lectures.flatMap((x) => labsFor.get(x).map((l) => ({ ...l, status: weakest([l.status, x.status]) })));
    const lab = [...lectures.filter((x) => x.c.calgetcLab === true), ...linked].sort(byRank)[0];
    // Finished work first, so the total is complete as soon as completed courses reach the minimum.
    const counted = [...lectures, ...linked].sort(byRank);
    let total = "missing";
    if (a && b) {
      const enough = counted.findIndex((_, i) => areaUnits(counted.slice(0, i + 1).map((x) => x.c), CALGETC_RULES.area5Units).met);
      if (enough >= 0) total = counted[enough].status;
    }
    const statuses = [a, b, lab].map((x) => x?.status || "missing").concat(total);
    // Filling a requirement matters more than how firmly another one is filled.
    return { a, b, lab, counted, statuses, score: statuses.reduce((s, x) => s + RANK[x] + (x === "missing" ? 0 : 10), 0) };
  };
  let best = evaluatePair();
  for (const a of [undefined, ...physical]) for (const b of [undefined, ...biological]) {
    const next = evaluatePair(a, b);
    if (next.score > best.score) best = next;
  }

  const problems = (area) => items.filter((x) => x.area === area).map((x) => x.problem).filter(Boolean);
  const lecture = (area, pick) => requirement(area, names.get(area), pick?.status || "missing", pick ? [pick] : [], pick ? pick.notes : problems(area));
  const labNotes = best.lab ? best.lab.notes
    : [...standAlone.map((l) => `${nameOf(l.c)} counts only when it is linked to the lecture used for 5A or 5B.`), ...problems("5C")];

  let [, , , total] = best.statuses;
  const totalNotes = [];
  if (total === "missing" && best.a && best.b) {
    const have = areaUnits(best.counted.map((x) => x.c), CALGETC_RULES.area5Units);
    totalNotes.push(`${one(have.units)} of ${have.needed} ${have.system} units.`);
    if (areaUnits([...physical, ...biological, ...best.counted.filter((x) => x.area === "5C")].map((x) => x.c), CALGETC_RULES.area5Units).met) {
      total = "review";
      totalNotes.push("Your extra science course would reach the minimum. Ask a counselor if it can count.");
    }
  }
  const { semester, quarter } = CALGETC_RULES.area5Units;
  return [
    lecture("5A", best.a), lecture("5B", best.b),
    requirement("5C", names.get("5C"), best.lab?.status || "missing", best.lab ? [best.lab] : [], labNotes),
    requirement("5", `Science units (${semester} semester or ${quarter} quarter)`, total, best.counted, totalNotes),
  ];
}

/** Every Cal-GETC coursework requirement as completed, projected, missing or needing a counselor's review. */
export function evaluateCalgetc(plan) {
  const items = (plan.courses || []).filter((c) => CALGETC_AREAS.includes(c.calgetcArea)).map(getcCourse);
  const names = new Map(CALGETC_RULES.areas);
  const inArea = (...areas) => items.filter((x) => areas.includes(x.area));
  const requirements = CALGETC_RULES.areas.flatMap(([area, name]) => {
    if (area === "4") return [socialSciences(name, inArea("4"))];
    if (area === "5A") return sciences(names, inArea("5A", "5B", "5C"));
    if (area === "5B" || area === "5C") return []; // decided with 5A
    return [singleCourse(area, name, inArea(area))];
  });
  const counts = { completed: 0, projected: 0, review: 0, missing: 0 };
  for (const r of requirements) counts[r.status] += 1;
  const warnings = [];
  if ((plan.ap || []).length) warnings.push("Exam credit isn't counted in this checklist. Ask a counselor which Cal-GETC areas your AP scores fill.");
  return { requirements, counts, missing: requirements.filter((r) => r.status === "missing").map((r) => r.area), complete: counts.completed === requirements.length, warnings };
}

export { AP_EXAMS };
