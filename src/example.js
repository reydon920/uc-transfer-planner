// A made-up student (not a real person) used by the "Load example" button and the tests.
// Course codes follow common California community college numbering; check real courses on ASSIST.
const c = (code, title, units, status, grade, areas = [], term = "", extra = {}) => ({
  school: extra.school || "Example Community College", code, title, units, system: extra.system || "semester",
  status, transferable: extra.transferable || "yes", grade, areas, term, level: "lower",
  csuTransferable: extra.csuTransferable || extra.transferable || "yes", csuAreas: extra.csu || [],
  calgetcArea: extra.getc || "", calgetcDiscipline: extra.discipline || "",
});

export const EXAMPLE_PLAN = {
  nonresident: false,
  courses: [
    c("ENGL C1000", "Academic Reading and Writing", 3, "completed", "A", ["E"], "Fall 2025", { csu: ["1A"], getc: "1A" }),
    c("ECON C2002", "Principles of Macroeconomics", 3, "completed", "A-", ["B"], "Fall 2025", { csu: ["GE"], getc: "4", discipline: "Economics" }),
    c("BUS 1", "Introduction to Business", 3, "completed", "A", [], "Fall 2025"),
    c("PSYC C1000", "Introduction to Psychology", 3, "completed", "B+", ["B"], "Spring 2026", { csu: ["GE"], getc: "4", discipline: "Psychology" }),
    c("PHIL 1", "Introduction to Philosophy", 3, "completed", "A", ["H"], "Spring 2026", { csu: ["GE"], getc: "3B" }),
    c("ACCT 1A", "Financial Accounting", 4, "completed", "B", [], "Spring 2026"),
    c("STAT 1", "Introduction to Statistics", 4, "completed", "A", ["M"], "Fall 2026", { school: "Example State University", system: "quarter", csu: ["2"], getc: "2" }),
    c("COMM 10", "Public Speaking", 4, "in_progress", "", [], "Fall 2026", { school: "Example State University", system: "quarter", csu: ["1C"], getc: "1C" }),
    c("ENGL C1001", "Critical Thinking and Writing", 4, "planned", "", ["E"], "Spring 2027", { csu: ["1B"], getc: "1B" }),
    c("ECON C2001", "Principles of Microeconomics", 3, "planned", "", ["B"], "Spring 2027", { csu: ["GE"], getc: "4", discipline: "Economics" }),
    c("MATH 2", "Calculus II", 5, "planned", "", ["M"], "Spring 2027", { csu: ["2"], getc: "2" }),
    c("ACCT 1B", "Managerial Accounting", 4, "planned", "", [], "Spring 2027", { transferable: "unknown" }),
    c("KIN 5", "Yoga", 1, "planned", "P", [], "Spring 2027"),
  ],
  ap: [
    { exam: "Calculus AB", score: 4 },
    { exam: "Physics 1", score: 3 },
    { exam: "Precalculus", score: 4 },
  ],
};
