import {
  isEarDrill,
  isChordDrill,
  compareAnswer,
  breakdown,
  skillStats,
} from "./review.js?v=2";
import { pitchClass } from "./curriculum.js?v=advanced-15";
import { SKILLS, staff, explanation } from "./course.js?v=advanced-15";

const title = (id) => SKILLS.find((s) => s.id === id).title;
function actionLabel(id) {
  if (isChordDrill(id)) return "换个根音练 3 题";
  return isEarDrill(id) ? "换个起音练 3 题" : "同类补练 3 题";
}
export function focusCard(row) {
  return `<section class="continue-card focus-card">
    <div class="continue-kicker">上次答对 ${row.total - row.errors} / ${row.total} 题</div>
    <div class="continue-copy"><h2>${title(row.id)}</h2></div>
    <button class="primary focus-action" data-act="boost" data-skill="${row.id}">${actionLabel(row.id)}</button>
  </section>`;
}
export function comparePanel(q, choice, icon) {
  const diff = compareAnswer(q, choice);
  if (!diff) return "";
  function listenRow(label, answer, notes, solution) {
    const names = notes
      .map((n, i) => {
        const tag = diff.changed.includes(i) ? "strong" : "span";
        return `<${tag}>${pitchClass(n)}</${tag}>`;
      })
      .join("");
    return `<button class="compare-row ${solution ? "solution" : ""}" data-act="demo"
      data-mode="${q.mode}" data-notes="${notes.map((n) => n.midi)}" aria-label="播放${label}，${answer}">
      <span><small>${label}</small><b>${answer}</b><span class="tones">${names}</span></span>
      <span class="compare-play">${icon("play")}</span></button>`;
  }
  return `<section class="feedback compare-panel">
    <h1>${q.chord ? "这两个和弦" : "这两个音程"}，哪里不同？</h1>
    ${listenRow("你的选择", choice, diff.selected, false)}
    ${listenRow("本题答案", q.correct, q.notes, true)}
    <p class="reason">${diff.reason}</p>
    <div class="review-links"><button class="textbtn" data-act="answer-audio" data-mode="up">逐音听本题</button>
    <button class="textbtn" data-act="related">对应讲解</button></div>
    <details class="answer-explanation"><summary>查看谱面与解析</summary>
      <div class="answer-detail">${staff(q.notes, { label: true, harmonic: q.mode === "harmonic", id: "answer-staff" })}
      <p>${explanation(q)}</p></div>
    </details>
    <p class="audio-state" data-audio-status aria-live="polite"></p>
  </section>`;
}
export function summaryCard(run) {
  const rows = breakdown(run);
  const lead = rows[0];
  const answered = rows.reduce((sum, r) => sum + r.total, 0);
  const wrong = rows.reduce((sum, r) => sum + r.errors, 0);
  const pending = run.questions.length - answered;
  const marks = run.questions
    .map((q, i) => {
      const a = run.answers[i];
      const state = !a?.checked ? "" : a.correct ? "hit" : "miss";
      return `<span class="${state}" aria-label="第${i + 1}题">${state === "hit" ? "对" : state === "miss" ? "错" : "–"}</span>`;
    })
    .join("");
  let advice = "";
  if (wrong) {
    advice = `${title(lead.id)}有 ${lead.errors} 题需要巩固。`;
    if (lead.confusion) {
      const pair = lead.confusion;
      const n = run.questions.filter(
        (q, i) =>
          q.skill === lead.id &&
          q.correct === pair.correct &&
          run.answers[i]?.checked &&
          run.answers[i].choice === pair.choice,
      ).length;
      advice = `${n} 次把${pair.correct}听成了${pair.choice}。`;
    }
  }
  const offer = wrong && run.kind !== "boost";
  return `<section class="review-card">
    <h1>${run.label}</h1>
    <div class="review-score"><b>${answered ? answered - wrong + " / " + answered : "—"}</b>题答对</div>
    <div class="tiny">${answered ? "正确率 " + Math.round((100 * (answered - wrong)) / answered) + "%" : "尚未检查答案"} · ${Math.floor(run.elapsed / 60000)} 分 ${Math.floor(run.elapsed / 1000) % 60} 秒${pending ? " · " + pending + " 题未完成" : ""}</div>
    <div class="review-strip">${marks}</div>
    ${advice ? `<p>${advice}</p>` : ""}
    ${
      offer
        ? `<button class="primary" data-act="boost" data-skill="${lead.id}">${actionLabel(lead.id)}</button>`
        : '<button class="primary" data-act="go" data-view="home">回到学习</button>'
    }
    <div class="review-links">
    ${wrong ? `<button class="textbtn" data-act="result-wrong">重练本次错题（${wrong}）</button>` : '<button class="textbtn" data-act="again">再练一组</button>'}
    ${offer ? '<button class="textbtn" data-act="go" data-view="home">回到学习</button>' : ""}
    </div></section>`;
}
export function report(db, level) {
  const rows = skillStats(db.attempts, db.level);
  return `<details class="skill-report"><summary>${level} · 专项表现</summary>
    <p class="tiny">${rows.length ? "保留的最近 1,000 题中，各专项近 20 题的答对数 / 已答数" : "完成练习后，这里会显示各专项的答题情况。"}</p>
    ${rows.map((r) => `<button data-act="lesson" data-skill="${r.id}">${r.title}<span>${r.correct} / ${r.n}</span></button>`).join("")}
  </details>`;
}
