// UC junior-transfer rules used by the planner. Every limit below is a published UC rule; sources are listed in RULES.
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

export function gpa(plan) {
  let points = 0, units = 0;
  for (const c of plan.courses || []) {
    const g = normGrade(c.grade);
    if (c.transferable !== "yes" || c.status !== "completed" || !(g in GRADE_POINTS)) continue;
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

export { AP_EXAMS };
