# The rules it uses

Every rule in the planner and where it comes from.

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

The AP values are in [src/ap-chart.js](../src/ap-chart.js) and the rules are in [src/rules.js](../src/rules.js), each with its source.
