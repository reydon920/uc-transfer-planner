# UC Transfer Planner

**Use it:** https://reydon920.github.io/uc-transfer-planner/

A free planner for California students transferring to the University of California as a junior. Add your courses and AP scores, and it shows:

- how many UC-transferable units you have, split into completed, AP, in progress and planned, against the 60 semester (90 quarter) units UC requires
- whether your courses and AP exams complete the seven-course pattern (2 English composition, 1 math, 4 breadth courses in at least two areas)
- your transferable GPA against the 2.4 minimum (2.8 for nonresidents)
- Pass/No Pass units against UC's 14-unit limit, and lower-division units against the 70-unit limit
- which courses you still need to confirm on ASSIST, and how many units each remaining term adds
- whether you meet the CSU's upper-division transfer minimums: 60 CSU-transferable units, 30 of them general education, a 2.0 GPA, and a C- or better in Cal-GETC areas 1A, 1B, 1C and 2

Your plan stays in your own browser. There's no account and no server, and nothing is uploaded. **Export plan** saves a JSON file you can import on another device or send to a counselor.

## Why it exists

Students who take classes at more than one college, use the CVC Exchange, or have AP credit end up adding units by hand across transcripts, quarter and semester systems and UC's AP chart. Mistakes are easy to make. For example, AP Calculus AB counts for 2.6 semester units at UC, not 4, and AP Precalculus counts for nothing. This planner does that math the same way every time.

## The rules it uses

| Rule | Value | Source |
|---|---|---|
| Units needed | 60 semester / 90 quarter UC-transferable units by the end of spring before fall entry | [UC basic transfer requirements](https://admission.universityofcalifornia.edu/admission-requirements/transfer-requirements/preparing-to-transfer/basic-requirements.html) |
| Quarter to semester | quarter units × 2/3 | UC states the requirement as 60 semester = 90 quarter units |
| Seven-course pattern | 2 UC-E, 1 UC-M, 4 from at least two of UC-H, UC-B, UC-S; each course at least 3 semester or 4 quarter units, C or better | [UC transfer requirements](https://admission.universityofcalifornia.edu/counselors/preparing-transfer-students/transfer-requirements.html) |
| Minimum GPA | 2.4 (California residents), 2.8 (nonresidents) | same |
| Pass/No Pass | at most 14 semester units toward the 60 | same |
| Lower-division limit | 70 semester units of course credit; AP units are not included | same |
| AP credit | UC systemwide chart, score of 3 or higher, shared maximums (for example Calculus AB + BC together give at most 5.3 semester units), only one English composition course from AP, and an exam with two designations meets only one requirement | [UC AP credit chart](https://admission.universityofcalifornia.edu/admission-requirements/ap-exam-credits/ap-credits/) |

### CSU upper-division transfer

| Rule | Value | Source |
|---|---|---|
| Units needed | 60 semester / 90 quarter transferable units, of which 30 semester / 45 quarter are general education | [CSU upper-division transfer](https://www.calstate.edu/apply/transfer/Pages/upper-division-transfer.aspx) |
| Minimum GPA | 2.0 across all transferable courses attempted (campuses and impacted majors can ask for more) | same |
| Four required areas | one course each in Cal-GETC 1A English Composition, 1B Critical Thinking and Composition, 1C Oral Communication and 2 Mathematical Concepts and Quantitative Reasoning (GE-Breadth A2, A3, A1, B4), C- or better | same |
| Good standing | eligible to re-enroll at your last college; the planner can't check this | same |

Each course has its own CSU-transferable answer, because a course can transfer to one system and not the other. A Pass grade in one of the four areas is flagged rather than counted, since the CSU asks for C- or better and doesn't say a Pass meets it. CSU credit for AP exams isn't counted yet: the CSU uses its [own exam chart](https://www.calstate.edu/apply/transfer/Pages/External-Exam-Credit.aspx), and the planner says so whenever you've entered an exam.

The AP values are in [src/ap-chart.js](src/ap-chart.js) and the rules are in [src/rules.js](src/rules.js), each with its source.

## What it can't tell you

- **Whether a specific course transfers.** You mark each course as transferable after checking [ASSIST](https://assist.org). The planner flags any course you haven't confirmed.
- **Campus and major requirements.** Each campus has its own major preparation, higher GPA expectations and course credit for AP exams.
- **Admission.** Meeting the minimums makes you eligible to be considered. It doesn't guarantee admission.

These numbers are an estimate. UC evaluates your official transcripts and score reports.

## Run it locally

The page is plain HTML and JavaScript with no build step and no dependencies. Browsers don't load JavaScript modules from `file://`, so serve the folder:

```sh
python -m http.server 8765
# open http://127.0.0.1:8765
```

Run the tests (Node 20 or newer, no installs):

```sh
node --test
```

## Roadmap

- CSU credit for AP exams, from the CSU's external exam chart
- Cal-GETC area tracking alongside the seven-course pattern
- Per-campus AP course credit (UCLA, Berkeley and the others differ from the systemwide chart)
- IB and A-Level exams
- Links from each planned course to its CVC Exchange listing

Found a wrong number or a rule that changed? [Open an issue](https://github.com/reydon920/uc-transfer-planner/issues) and include the source.

## License

MIT
