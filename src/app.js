import { evaluate, evaluateCsu, evaluateCalgetc, courseCredit, AREA_NAMES, CALGETC_RULES } from "./rules.js";
import { blank, sanitize, uid } from "./plan.js";
import { AP_EXAMS } from "./ap-chart.js";
import { EXAMPLE_PLAN } from "./example.js";

const KEY = "uc-transfer-planner:v1";
const $ = (sel) => document.querySelector(sel);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") n.className = v;
    else if (k.startsWith("on")) n.addEventListener(k.slice(2), v);
    else n.setAttribute(k, v);
  }
  for (const kid of kids.flat()) n.append(kid instanceof Node ? kid : document.createTextNode(String(kid ?? "")));
  return n;
};
const fmt = (n) => (Math.round(n * 10) / 10).toString();
const STATUS = { completed: "Completed", in_progress: "In progress", planned: "Planned" };
const GETC_STATUS = { completed: "Completed", projected: "Projected", missing: "Missing", review: "Needs review" };

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? sanitize(JSON.parse(raw)) : blank();
  } catch {
    return blank();
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(plan));
  } catch {
    /* private mode or storage blocked: the plan still works for this visit; Export keeps a copy */
  }
}

let plan = load();

function render() {
  const r = evaluate(plan, { resident: !plan.nonresident });
  $("#nonresident").checked = plan.nonresident;
  $("#projected").textContent = fmt(r.units.projected);
  const status = $("#status");
  if (r.ready && r.pendingCourses === 0) { status.textContent = "Eligible on paper"; status.className = "pill good"; }
  else if (r.ready) { status.textContent = "On track if every planned course is finished"; status.className = "pill ok"; }
  else { status.textContent = r.units.needed > 0 ? `${fmt(r.units.needed)} units short` : "Pattern or GPA incomplete"; status.className = "pill warn"; }

  const parts = [
    ["completed", "Completed", r.units.completed],
    ["ap", "AP credit", r.units.ap],
    ["progress", "In progress", r.units.inProgress],
    ["planned", "Planned", r.units.planned],
  ];
  const scale = Math.max(60, r.units.projected);
  const bar = $("#bar");
  bar.replaceChildren(...parts.filter((p) => p[2] > 0).map(([k, label, v]) => el("span", { class: `seg ${k}`, style: `width:${(v / scale) * 100}%`, title: `${label}: ${fmt(v)}` })));
  bar.append(el("span", { class: "goal", style: `left:${(60 / scale) * 100}%` }));
  bar.setAttribute("aria-label", parts.map((p) => `${p[1]} ${fmt(p[2])}`).join(", ") + " of 60 units");
  $("#legend").replaceChildren(...parts.map(([k, label, v]) => el("li", {}, el("i", { class: `dot ${k}` }), `${label} ${fmt(v)}`)));

  $("#gpa").textContent = r.gpa.value === null ? "–" : r.gpa.value.toFixed(2);
  $("#pnp").textContent = `${fmt(r.pnp.units)} / ${r.pnp.limit}`;
  $("#lower").textContent = `${fmt(r.lowerDivision.units)} / ${r.lowerDivision.cap}`;
  $("#unknown").textContent = fmt(r.units.unknown);
  $("#warnings").replaceChildren(...r.warnings.map((w) => el("li", {}, w)));

  const slot = (title, items, need) => el("div", { class: "slot" },
    el("h3", {}, `${title} `, el("span", { class: items.length >= need ? "count done" : "count" }, `${items.length}/${need}`)),
    el("ul", {}, items.length ? items.map((i) => el("li", { class: i.done ? "done" : "plan" }, i.label, i.area && "HBS".includes(i.area) ? el("small", {}, ` · ${AREA_NAMES[i.area]}`) : "", i.done ? "" : el("small", {}, " · planned"))) : el("li", { class: "none" }, "Nothing yet")));
  $("#pattern").replaceChildren(
    slot("English composition", r.pattern.english, 2),
    slot("Math", r.pattern.math, 1),
    slot("Breadth (2+ areas)", r.pattern.breadth, 4));

  const csu = evaluateCsu(plan);
  $("#csu-units").textContent = fmt(csu.units.projected);
  $("#csu-ge").textContent = `${fmt(csu.ge.projected)} / ${csu.ge.needed}`;
  $("#csu-gpa").textContent = csu.gpa.value === null ? "–" : csu.gpa.value.toFixed(2);
  $("#csu-unknown").textContent = fmt(csu.units.unknown);
  const csuStatus = $("#csu-status");
  if (csu.ready && csu.pendingCourses === 0) { csuStatus.textContent = "Meets CSU minimums on paper"; csuStatus.className = "pill good"; }
  else if (csu.ready) { csuStatus.textContent = "On track if every planned course is finished"; csuStatus.className = "pill ok"; }
  else { csuStatus.textContent = csu.units.needed > 0 ? `${fmt(csu.units.needed)} units short` : "Areas, GE units or GPA incomplete"; csuStatus.className = "pill warn"; }
  $("#golden").replaceChildren(...csu.goldenFour.map((s) => el("div", { class: "slot" },
    el("h3", {}, `${s.area} ${s.name} `, el("span", { class: s.course ? "count done" : "count" }, s.course ? "1/1" : "0/1")),
    el("ul", {}, el("li", { class: s.course ? (s.done ? "done" : "plan") : "none" }, s.course || "Nothing yet", s.course && !s.done ? el("small", {}, " · planned") : "")))));
  $("#csu-warnings").replaceChildren(...csu.warnings.map((w) => el("li", {}, w)));

  renderCalgetc();

  const tbody = $("#courses tbody");
  tbody.replaceChildren(...plan.courses.map((c) => el("tr", {},
    el("td", {}, el("strong", {}, c.code), c.title ? el("div", { class: "muted" }, c.title) : ""),
    el("td", {}, c.school),
    el("td", {}, c.term),
    el("td", {}, `${fmt(c.units)} ${c.system === "quarter" ? "qtr" : "sem"}`, c.system === "quarter" ? el("div", { class: "muted" }, `${fmt(courseCredit({ ...c, transferable: "yes" }))} sem`) : ""),
    el("td", {}, STATUS[c.status]),
    el("td", {}, `UC ${{ yes: "Yes", no: "No", unknown: "Check" }[c.transferable]}`, el("div", { class: "muted" }, `CSU ${{ yes: "Yes", no: "No", unknown: "Check" }[c.csuTransferable]}`)),
    el("td", {}, c.grade || "–"),
    el("td", {}, c.areas.join(", ") || "–", c.csuAreas.length ? el("div", { class: "muted" }, `CSU ${c.csuAreas.join(", ")}`) : "",
      c.calgetcArea ? el("div", { class: "muted" }, `Cal-GETC ${c.calgetcArea}${c.calgetcLab ? " + lab" : ""}`) : ""),
    el("td", { class: "row-actions" },
      el("button", { type: "button", class: "ghost small", onclick: () => edit(c.id) }, "Edit"),
      el("button", { type: "button", class: "ghost small danger", onclick: () => remove("courses", c.id) }, "Remove")))));
  $("#no-courses").hidden = plan.courses.length > 0;

  $("#ap tbody").replaceChildren(...plan.ap.map((a) => {
    const row = r.apRows.find((x) => x.exam.toLowerCase() === a.exam.toLowerCase() && x.score === a.score) || { units: 0, note: "" };
    return el("tr", {}, el("td", {}, a.exam), el("td", {}, a.score), el("td", {}, fmt(row.units)), el("td", { class: "muted" }, row.note || ""),
      el("td", { class: "row-actions" }, el("button", { type: "button", class: "ghost small danger", onclick: () => remove("ap", a.id) }, "Remove")));
  }));

  $("#terms-table tbody").replaceChildren(...(r.byTerm.length ? r.byTerm.map((t) => el("tr", {}, el("td", {}, t.term), el("td", {}, t.courses), el("td", {}, fmt(t.units)), el("td", {}, t.unconfirmed || "–")))
    : [el("tr", {}, el("td", { colspan: "4", class: "muted" }, "No in-progress or planned courses."))]));
  $("#terms").replaceChildren(...[...new Set(plan.courses.map((c) => c.term).filter(Boolean))].map((t) => el("option", { value: t })));
}

function renderCalgetc() {
  const { requirements, counts, complete, warnings } = evaluateCalgetc(plan);
  $("#getc-done").textContent = counts.completed;
  $("#getc-total").textContent = ` / ${requirements.length} requirements`;
  const status = $("#getc-status");
  if (complete) { status.textContent = "Coursework complete on paper"; status.className = "pill good"; }
  else if (counts.missing) { status.textContent = `${counts.missing} still missing`; status.className = "pill warn"; }
  else if (counts.review) { status.textContent = `${counts.review} to review with a counselor`; status.className = "pill ok"; }
  else { status.textContent = "On track if every planned course is finished"; status.className = "pill ok"; }
  for (const key of ["projected", "missing", "review"]) $(`#getc-${key}`).textContent = counts[key];
  $("#getc").replaceChildren(...requirements.map((r) => el("div", { class: "slot", "data-area": r.area, "data-status": r.status },
    el("h3", {}, `${r.area} ${r.name} `, el("span", { class: `state ${r.status}` }, GETC_STATUS[r.status])),
    el("ul", {}, r.courses.length ? r.courses.map((c) => el("li", { class: c.status === "completed" ? "done" : "plan" }, c.label,
      c.discipline ? el("small", {}, ` · ${c.discipline}`) : "", c.status === "completed" ? "" : el("small", {}, ` · ${GETC_STATUS[c.status].toLowerCase()}`))) : el("li", { class: "none" }, "Nothing yet")),
    ...r.notes.map((n) => el("p", { class: "note" }, n)))));
  $("#getc-warnings").replaceChildren(...warnings.map((w) => el("li", {}, w)));
}

function update(mutator) {
  mutator();
  persist();
  render();
}

function remove(list, id) {
  update(() => {
    plan[list] = plan[list].filter((x) => x.id !== id);
    for (const c of plan.courses) if (c.calgetcLecture === id) c.calgetcLecture = "";
  });
}

const form = $("#course-form");
$("#getc-area").append(...CALGETC_RULES.areas.map(([area, name]) => el("option", { value: area }, area === "5C" ? "5C Stand-alone laboratory" : `${area} ${name}`)));

// Shows only the Cal-GETC details the chosen area needs, and lists the plan's science lectures for a stand-alone lab.
function syncCalgetc(lecture = form.elements.calgetcLecture.value) {
  const area = form.elements.calgetcArea.value;
  $("#getc-discipline").hidden = area !== "4";
  form.elements.calgetcDiscipline.required = area === "4";
  $("#getc-lab").hidden = area !== "5A" && area !== "5B";
  $("#getc-lecture").hidden = area !== "5C";
  const lectures = plan.courses.filter((c) => ["5A", "5B"].includes(c.calgetcArea) && c.id !== form.elements.id.value);
  form.elements.calgetcLecture.replaceChildren(
    el("option", { value: "" }, lectures.length ? "Choose the lecture" : "Add the 5A or 5B lecture first"),
    ...lectures.map((c) => el("option", { value: c.id }, `${c.calgetcArea} ${[c.code, c.title].filter(Boolean).join(" ")}`)));
  form.elements.calgetcLecture.value = lectures.some((c) => c.id === lecture) ? lecture : "";
}
form.elements.calgetcArea.addEventListener("change", () => syncCalgetc());

function edit(id) {
  const c = plan.courses.find((x) => x.id === id);
  if (!c) return;
  for (const [k, v] of Object.entries(c)) if (form.elements[k] && !["areas", "csuAreas", "calgetcLab"].includes(k)) form.elements[k].value = v;
  form.querySelectorAll('input[name="areas"]').forEach((b) => { b.checked = c.areas.includes(b.value); });
  form.querySelectorAll('input[name="csuAreas"]').forEach((b) => { b.checked = c.csuAreas.includes(b.value); });
  form.elements.calgetcLab.checked = c.calgetcLab;
  syncCalgetc(c.calgetcLecture);
  $("#save-course").textContent = "Save changes";
  $("#cancel-edit").hidden = false;
  form.scrollIntoView({ behavior: "smooth", block: "start" });
}
function resetForm() {
  const keep = { school: form.elements.school.value, term: form.elements.term.value, status: form.elements.status.value };
  form.reset();
  form.elements.id.value = "";
  Object.assign(form.elements.school, { value: keep.school });
  form.elements.term.value = keep.term;
  form.elements.status.value = keep.status;
  $("#save-course").textContent = "Add course";
  $("#cancel-edit").hidden = true;
  syncCalgetc("");
}
form.addEventListener("submit", (ev) => {
  ev.preventDefault();
  const f = new FormData(form);
  const course = sanitize({ courses: [{ ...Object.fromEntries(f), areas: f.getAll("areas"), csuAreas: f.getAll("csuAreas"), calgetcLab: f.has("calgetcLab"), id: f.get("id") || uid() }] }).courses[0];
  update(() => {
    const i = plan.courses.findIndex((x) => x.id === course.id);
    if (i >= 0) plan.courses[i] = course; else plan.courses.push(course);
  });
  resetForm();
  form.elements.code.focus();
});
$("#cancel-edit").addEventListener("click", resetForm);

$("#ap-exam").replaceChildren(...AP_EXAMS.map((x) => el("option", { value: x.exam }, x.exam)));
$("#ap-form").addEventListener("submit", (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  update(() => plan.ap.push({ id: uid(), exam: f.get("exam"), score: Number(f.get("score")) }));
});

$("#nonresident").addEventListener("change", (ev) => update(() => { plan.nonresident = ev.target.checked; }));
$("#export").addEventListener("click", () => {
  const blob = new Blob([JSON.stringify(plan, null, 2)], { type: "application/json" });
  const a = el("a", { href: URL.createObjectURL(blob), download: "transfer-plan.json" });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$("#import").addEventListener("change", async (ev) => {
  const file = ev.target.files[0];
  ev.target.value = "";
  if (!file) return;
  try {
    const data = sanitize(JSON.parse(await file.text()));
    if (plan.courses.length + plan.ap.length && !confirm("Replace your current plan with the imported one?")) return;
    update(() => { plan = data; });
  } catch {
    alert("That file isn't a plan exported from this planner.");
  }
});
$("#sample").addEventListener("click", () => {
  if (plan.courses.length + plan.ap.length && !confirm("Replace your current plan with the example?")) return;
  update(() => { plan = sanitize(structuredClone(EXAMPLE_PLAN)); });
});
$("#clear").addEventListener("click", () => {
  if (confirm("Remove every course and exam from this browser? Export first if you want a copy.")) update(() => { plan = blank(); });
});

render();
syncCalgetc("");
