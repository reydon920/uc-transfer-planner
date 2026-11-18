// UC systemwide AP exam credit chart, copied from
// https://admission.universityofcalifornia.edu/admission-requirements/ap-exam-credits/ap-credits/
// (read 2026-11-18). Semester values are UC's own published figures (UC rounds 4 quarter units to 2.6).
// `areas` are the UC transfer seven-course-pattern designations shown on that page:
// E = English composition, M = math, H = arts and humanities, B = behavioral and social sciences,
// S = physical and biological sciences. An exam with several designations can meet only one requirement.
// `group` exams share one maximum (UC's "maximum for both/all exams" notes).
// Campuses grant their own course credit; this chart only covers units and transfer-pattern use.

export const AP_SOURCE = "https://admission.universityofcalifornia.edu/admission-requirements/ap-exam-credits/ap-credits/";
export const AP_MIN_SCORE = 3;

export const AP_GROUP_MAX = {
  "art-design": { quarter: 8, semester: 5.3 },
  english: { quarter: 8, semester: 5.3 },
  calculus: { quarter: 8, semester: 5.3 },
  physics: { quarter: 8, semester: 5.3 },
};

const e = (exam, quarter, semester, areas, group) => ({ exam, quarter, semester, areas, group: group || null });

export const AP_EXAMS = [
  e("African American Studies", 4, 2.6, []),
  e("2-D Art and Design", 8, 5.3, [], "art-design"),
  e("3-D Art and Design", 8, 5.3, [], "art-design"),
  e("Drawing", 8, 5.3, [], "art-design"),
  e("Art History", 8, 5.3, ["H"]),
  e("Biology", 8, 5.3, ["S"]),
  e("Calculus AB", 4, 2.6, ["M"], "calculus"),
  e("Calculus BC", 8, 5.3, ["M"], "calculus"),
  e("Chemistry", 8, 5.3, ["S"]),
  e("Chinese Language and Culture", 8, 5.3, ["H"]),
  e("Computer Science A", 8, 5.3, []),
  e("Computer Science Principles", 8, 5.3, []),
  e("English Language and Composition", 8, 5.3, ["E"], "english"),
  e("English Literature and Composition", 8, 5.3, ["E", "H"], "english"),
  e("Environmental Science", 4, 2.6, ["S"]),
  e("European History", 8, 5.3, ["B", "H"]),
  e("French Language and Culture", 8, 5.3, ["H"]),
  e("German Language and Culture", 8, 5.3, ["H"]),
  e("Government and Politics: Comparative", 4, 2.6, ["B"]),
  e("Government and Politics: United States", 4, 2.6, ["B"]),
  e("Human Geography", 4, 2.6, ["B"]),
  e("Italian Language and Culture", 8, 5.3, ["H"]),
  e("Japanese Language and Culture", 8, 5.3, ["H"]),
  e("Latin", 8, 5.3, ["H"]),
  e("Macroeconomics", 4, 2.6, ["B"]),
  e("Microeconomics", 4, 2.6, ["B"]),
  e("Modern World History", 8, 5.3, ["B", "H"]),
  e("Music Theory", 8, 5.3, ["H"]),
  e("Physics 1", 8, 5.3, ["S"], "physics"),
  e("Physics 2", 8, 5.3, ["S"], "physics"),
  e("Physics C Electricity and Magnetism", 4, 2.6, ["S"], "physics"),
  e("Physics C Mechanics", 4, 2.6, ["S"], "physics"),
  e("Precalculus", 0, 0, []), // "No credit is awarded for the Precalculus exam offered in 2024 and beyond."
  e("Psychology", 4, 2.6, ["B"]),
  e("Spanish Language and Culture", 8, 5.3, ["H"]),
  e("Spanish Literature and Culture", 8, 5.3, ["H"]),
  e("Statistics", 4, 2.6, ["M"]),
  e("United States History", 8, 5.3, ["B", "H"]),
];

export function findExam(name) {
  return AP_EXAMS.find((x) => x.exam.toLowerCase() === String(name).trim().toLowerCase()) || null;
}
