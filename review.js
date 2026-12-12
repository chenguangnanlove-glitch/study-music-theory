import {
  makeQuestion,
  levelOf,
  SKILLS,
  shuffle,
  interval,
  INTERVALS,
} from "./course.js?v=advanced-15";
import { pitchClass } from "./curriculum.js?v=advanced-15";
import { TRIADS, triad } from "./intermediate.js?v=advanced-15";
import { SEVENTHS, seventh } from "./advanced.js?v=advanced-15";

export const isEarDrill = (id) =>
  ["thirds", "ear", "b-chord-ear", "a-seventh-ear"].includes(id);
export const isChordDrill = (id) =>
  ["b-chord-ear", "a-seventh-ear"].includes(id);

export function compareAnswer(q, choice) {
  if (
    !isEarDrill(q.skill) ||
    !q.options.includes(choice) ||
    choice === q.correct
  )
    return null;
  const root = q.notes[0];
  let selected;
  if (isChordDrill(q.skill)) {
    const seventhChord = q.skill === "a-seventh-ear";
    const specs = seventhChord ? SEVENTHS : TRIADS;
    const kind = specs.findIndex((spec) => spec.name === choice);
    if (kind < 0) return null;
    selected = (seventhChord ? seventh : triad)(root, kind);
  } else {
    const spec = INTERVALS.find((item) => item.name === choice);
    if (!spec) return null;
    selected = interval(root, spec, q.direction);
  }
  const changed = selected.flatMap((n, i) =>
    n.midi === q.notes[i].midi ? [] : [i],
  );
  const changes = changed.map((i) => {
    const delta = q.notes[i].midi - selected[i].midi;
    const amount = Math.abs(delta) === 1 ? "半音" : Math.abs(delta) + " 个半音";
    return (
      pitchClass(selected[i]) +
      (delta > 0 ? " 升高" : " 降低") +
      amount +
      "到 " +
      pitchClass(q.notes[i])
    );
  });
  return { selected, changed, reason: changes.join("，") + "。" };
}

export function breakdown(run) {
  const rows = new Map();
  run.questions.forEach((q, i) => {
    const answer = run.answers[i];
    if (!answer?.checked) return;
    if (!rows.has(q.skill))
      rows.set(q.skill, {
        id: q.skill,
        total: 0,
        errors: 0,
        mode: q.mode,
        roots: [],
      });
    const row = rows.get(q.skill);
    row.total++;
    if (answer.correct) return;
    row.errors++;
    row.mode = q.mode;
    if (isEarDrill(q.skill)) {
      row.roots.push(q.notes[0].midi % 12);
      row.confusion = { correct: q.correct, choice: answer.choice };
    }
  });
  return [...rows.values()].sort((a, b) => b.errors - a.errors);
}

export function updateFocus(db, run) {
  db.focus ||= {};
  for (const row of breakdown(run)) {
    if (row.errors) db.focus[row.id] = { ...row, date: Date.now() };
    else if (row.total >= 3) delete db.focus[row.id];
  }
}

export function recommend(db) {
  const rows = Object.values(db.focus || {}).filter(
    (row) => levelOf(row.id) === db.level,
  );
  return rows.sort((a, b) => b.date - a.date || b.errors - a.errors)[0];
}

// Keep the original generator's notation, answer and explanation together.
export function followUp(row, seed = Math.floor(Math.random() * 1e9)) {
  const questions = [];
  const ear = isEarDrill(row.id);
  const roots = new Set();
  const missed = row.roots[row.roots.length - 1];
  const pair = row.confusion;
  const targets = pair
    ? shuffle([
        pair.choice,
        pair.correct,
        Math.random() < 0.5 ? pair.choice : pair.correct,
      ])
    : [];
  for (let i = 0; i < 3; i++) {
    let candidate;
    for (let attempt = 0; attempt < 500; attempt++) {
      const q = makeQuestion(
        row.id,
        i,
        seed + attempt * 997,
        "varied",
        row.mode,
      );
      if (!ear) {
        candidate = q;
        if (
          !questions.some(
            (old) => old.title === q.title && old.correct === q.correct,
          )
        )
          break;
        continue;
      }
      const root = q.notes[0];
      if (root.acc || roots.has(root.midi % 12) || root.midi % 12 === missed)
        continue;
      candidate = q;
      if (!targets.length || q.correct === targets[i]) break;
    }
    if (!candidate)
      candidate = makeQuestion(row.id, i, seed, "varied", row.mode);
    if (ear) roots.add(candidate.notes[0].midi % 12);
    questions.push(candidate);
  }
  return questions;
}

export function skillStats(attempts, level) {
  return SKILLS.filter((s) => levelOf(s.id) === level)
    .map((s) => {
      const recent = attempts.filter((a) => a.skill === s.id).slice(-20);
      return {
        title: s.title,
        id: s.id,
        n: recent.length,
        correct: recent.filter((a) => a.correct).length,
      };
    })
    .filter((s) => s.n)
    .sort((a, b) => a.correct / a.n - b.correct / b.n);
}
