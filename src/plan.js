// The saved plan: what a blank one looks like, and how a stored or imported one is cleaned before the planner uses it.
import { AREA_NAMES, CALGETC_AREAS, CSU_AREAS } from "./rules.js";

export const uid = () => (globalThis.crypto?.randomUUID ? crypto.randomUUID() : Date.now().toString(36) + Math.random().toString(36).slice(2));

export function blank() {
  return { courses: [], ap: [], nonresident: false };
}

// Imported files are untrusted: keep only known fields and types.
export function sanitize(data) {
  const pick = (v, allowed, dflt) => (allowed.includes(v) ? v : dflt);
  const str = (v, max = 120) => (typeof v === "string" ? v.slice(0, max) : "");
  const courses = Array.isArray(data?.courses) ? data.courses : [];
  const ap = Array.isArray(data?.ap) ? data.ap : [];
  // Plans saved before the Cal-GETC checklist have no area, and none is guessed from their CSU tags. The details are kept
  // only for the areas that use them: a discipline for 4, an included lab for 5A or 5B, a linked lecture for 5C.
  const calgetc = (c) => {
    const area = pick(c.calgetcArea, CALGETC_AREAS, "");
    return {
      calgetcArea: area,
      calgetcDiscipline: area === "4" ? str(c.calgetcDiscipline, 60).trim() : "",
      calgetcLab: (area === "5A" || area === "5B") && c.calgetcLab === true,
      calgetcLecture: area === "5C" ? str(c.calgetcLecture, 40) : "",
    };
  };
  return {
    nonresident: data?.nonresident === true,
    courses: courses.slice(0, 500).map((c) => ({
      id: str(c.id, 40) || uid(),
      school: str(c.school), code: str(c.code, 40), title: str(c.title), term: str(c.term, 40),
      units: Math.max(0, Math.min(30, Number(c.units) || 0)),
      system: pick(c.system, ["semester", "quarter"], "semester"),
      status: pick(c.status, ["completed", "in_progress", "planned"], "planned"),
      transferable: pick(c.transferable, ["yes", "no", "unknown"], "unknown"),
      // Plans saved before CSU support have no answer here; "unknown" asks the student to check rather than assume.
      csuTransferable: pick(c.csuTransferable, ["yes", "no", "unknown"], "unknown"),
      grade: pick(String(c.grade || "").toUpperCase(), ["", "A+", "A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D", "D-", "F", "P", "NP", "W"], ""),
      level: pick(c.level, ["lower", "upper"], "lower"),
      areas: (Array.isArray(c.areas) ? c.areas : []).filter((a) => a in AREA_NAMES),
      csuAreas: (Array.isArray(c.csuAreas) ? c.csuAreas : []).filter((a) => CSU_AREAS.includes(a)),
      ...calgetc(c),
    })),
    ap: ap.slice(0, 60).map((a) => ({ id: str(a.id, 40) || uid(), exam: str(a.exam, 80), score: Math.max(1, Math.min(5, Number(a.score) || 1)) })),
  };
}
