# Details

Every rule in the planner and where it comes from, what it can't tell you, and how to run it.

## UC

| Rule | Value | Source |
|---|---|---|
| Units needed | 60 semester / 90 quarter UC-transferable units by the end of spring before fall entry | [UC basic transfer requirements](https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/preparing-to-transfer/basic-requirements.html) |
| Quarter to semester | quarter units × 2/3 | UC states the requirement as 60 semester = 90 quarter units |
| Seven-course pattern | 2 UC-E, 1 UC-M, 4 from at least two of UC-H, UC-B, UC-S; each course at least 3 semester or 4 quarter units, C or better | [UC transfer requirements](https://admission.universityofcalifornia.edu/counselors/preparing-transfer-students/transfer-requirements.html) |
| Minimum GPA | 2.4 (California residents), 2.8 (nonresidents) | same |
| Pass/No Pass | at most 14 semester units toward the 60 | same |
| Lower-division limit | 70 semester units of course credit; AP units are not included | same |
| AP credit | UC systemwide chart, score of 3 or higher, shared maximums (for example Calculus AB + BC together give at most 5.3 semester units), only one English composition course from AP, and an exam with two designations meets only one requirement | [UC AP credit chart](https://admission.universityofcalifornia.edu/admission-requirements/ap-exam-credits/ap-credits/) |

## CSU upper-division transfer

| Rule | Value | Source |
|---|---|---|
| Units needed | 60 semester / 90 quarter transferable units, of which 30 semester / 45 quarter are general education | [CSU upper-division transfer](https://www.calstate.edu/apply/transfer/Pages/upper-division-transfer.aspx) |
| Minimum GPA | 2.0 across all transferable courses attempted (campuses and impacted majors can ask for more) | same |
| Four required areas | one course each in Cal-GETC 1A English Composition, 1B Critical Thinking and Composition, 1C Oral Communication and 2 Mathematical Concepts and Quantitative Reasoning (GE-Breadth A2, A3, A1, B4), C- or better | same |
| Good standing | eligible to re-enroll at your last college; the planner can't check this | same |

Each course has its own CSU-transferable answer, because a course can transfer to one system and not the other. A Pass grade in one of the four areas is flagged rather than counted, since the CSU asks for C- or better and doesn't say a Pass meets it. CSU credit for AP exams isn't counted yet: the CSU uses its [own exam chart](https://www.calstate.edu/apply/transfer/Pages/External-Exam-Credit.aspx), and the planner says so whenever you've entered an exam.

## Cal-GETC checklist

Rules from the [ICAS Cal-GETC Standards, version 1.4](https://icas-ca.org/wp-content/uploads/2026/07/Cal-GETC_Standards_1v4_Final_r.pdf) (2026).

| Rule | Value | Section |
|---|---|---|
| Areas | one course each in 1A, 1B, 1C, 2, 3A, 3B, 5A, 5B and 6, two in Area 4, and a lab (5C) | 2 |
| Grade | C or better in every course; a C- doesn't count | 8.1 |
| Units per course | at least 3 semester or 4 quarter units; a stand-alone lab needs at least 1 | 7, 9.5.3 |
| One area per course | a course listed in several areas is used in one, except that a science course with a lab also fills 5C | 4, 9 |
| Transferability | the course must transfer to both UC and CSU | 5.3 |
| Area 4 | two courses from two disciplines, 6 semester or 8 quarter units | 9.4 |
| Area 5 | one physical and one biological science course, 7 semester or 9 quarter units in all | 9.5 |
| Lab | included in the 5A or 5B course, or a separate lab that goes with one of those two courses | 9.5.2 |
| Mixed units | when an area has both semester and quarter courses, convert to whichever system helps (semester × 1.5, or quarter × 2/3) | 7.1 |

You choose each course's area after looking it up under Cal-GETC on [ASSIST](https://assist.org). Areas are never filled in from CSU tags, so older plans start blank.

Each requirement gets one of four answers:

- **Completed**: finished with a C or better.
- **Projected**: in progress, planned, or finished with no grade entered yet.
- **Missing**: nothing in the plan fills it. If a course almost does, the note says what stopped it.
- **Needs review**: a counselor has to decide.

When several courses fit, finished work is used first. In Area 5 the planner picks the pair of lectures that fills the most requirements, because the lab has to go with one of them. The Area 5 unit total has its own line, so the list shows 12 requirements.

### What goes to a counselor

- Pass grades. They count only if the college's policy says a Pass equals a C or better, and at most 14 semester (21 quarter) units can count (section 8.2).
- Sequences of smaller English composition or math courses, at least 2 semester or 3 quarter units each (section 7).
- Two Area 4 courses in one discipline. The requirement stays missing unless a counselor confirms they are an interdisciplinary sequence (section 9.4).
- Upper-division courses, which count only in limited cases (section 5.2.4).
- Courses not yet confirmed as transferable to both UC and CSU.
- An extra science course that would bring Area 5 up to its unit minimum.
- AP, IB and other exam credit. The checklist doesn't count any of it yet; Cal-GETC has its own exam tables (section 6).

The checklist covers coursework only. It can't check that a course was on the college's approved list when you took it, whether two differently worded disciplines are the same department, or whether you can still use an older pattern (Cal-GETC began in Fall 2025). A California community college certifies the finished pattern. Cal-GETC isn't an admission requirement for UC or CSU, though some programs ask for it (section 3.1).

## What it can't tell you

- If a specific class transfers. That's what ASSIST is for.
- What each campus or major wants on top of the minimums.
- If you'll get in. Meeting the minimums only makes you eligible, and UC goes off your official transcripts.

## Run it locally

```sh
python -m http.server 8765   # then open http://127.0.0.1:8765
node --test                  # tests, Node 20 or newer
```

The AP values are in [src/ap-chart.js](../src/ap-chart.js) and the rules are in [src/rules.js](../src/rules.js), each with its source. Found a wrong number? [Open an issue](https://github.com/reydon920/uc-transfer-planner/issues) and link the source.
