import { recommend, updateFocus, followUp } from "./review.js?v=2";
import {
  comparePanel,
  focusCard,
  summaryCard,
  report,
} from "./review-ui.js?v=2";
import { pauseRunClock, resumeRunClock } from "./run-clock.js?v=advanced-15";
import {
  practicePreferences,
  missedQuestions,
} from "./practice-flow.js?v=advanced-15";
import { briefFeedback } from "./feedback.js?v=advanced-15";
import {
  groupsFor,
  ALL_GROUPS,
  LEVELS,
  levelOf,
  isNewSkill,
  groupFor,
  newLesson,
  notation,
  optionMarkup,
} from "./course.js?v=advanced-15";
import {
  note,
  interval,
  INTERVALS,
  SKILLS,
  staff,
  pitchName,
  explanation,
  makeQuestion,
  shuffle,
  inversion,
} from "./course.js?v=advanced-15";
import { createProgress } from "./progress.js?v=advanced-15";
import { Piano } from "./piano.js?v=advanced-15";
const STORE = "jianle-interval-v2";
let initial = {};
try {
  initial = JSON.parse(localStorage.getItem(STORE) || "{}");
} catch {}
const db = createProgress(initial);
const preferences = practicePreferences(db.settings.practice);
let practiceOptionsOpen = false;
let GROUPS = groupsFor(db.level),
  recordFilter = "all",
  wrongReturn = "mine";
const app = document.querySelector("#app");
let group = "sound",
  view = "home",
  skill = "names",
  difficulty = preferences.difficulty,
  mode = preferences.intervalMode,
  count = preferences.count,
  quiz = null,
  result = null,
  showMap = false;
group = GROUPS[0].id;
skill = GROUPS[0].skills[0];
let highlightFrame = 0,
  highlightedNotes = [];
let audioStatus = "ready",
  audioMessage = "";
const openChapters = { primary: null, intermediate: null, advanced: null };
const piano = new Piano((status, message) => {
  audioStatus = status;
  audioMessage = message || "";
  updateAudio();
});
piano.volume = db.settings.volume;
piano.duration = db.settings.duration;
function questionForButton(el) {
  return el.dataset.index !== undefined
    ? result?.questions[Number(el.dataset.index)]
    : quiz?.questions[quiz.index];
}
function sequenceNotes(seq) {
  return [...new Set([48, ...seq.flatMap((e) => e.notes)])];
}
function notesForButton(el) {
  if (el.dataset.sequence)
    return sequenceNotes(JSON.parse(decodeURIComponent(el.dataset.sequence)));
  const q = questionForButton(el);
  if (el.dataset.act !== "demo" && q?.sequence)
    return sequenceNotes(q.sequence);
  if (el.dataset.act === "demo") return el.dataset.notes.split(",").map(Number);
  if (["play-q", "chord-arpeggio", "answer-audio"].includes(el.dataset.act))
    return q?.notes.map((n) => n.midi) || [];
  if (el.dataset.act === "review-audio")
    return (
      result?.questions[Number(el.dataset.index)]?.notes.map((n) => n.midi) ||
      []
    );
  return [];
}
function updateAudio() {
  if (!piano.playing) {
    clearNoteHighlight();
    document
      .querySelectorAll(".sounding")
      .forEach((b) => b.classList.remove("sounding"));
  }
  let preparing = false,
    failed = false;
  document
    .querySelectorAll(
      '[data-act="demo"],[data-act="play-q"],[data-act="review-audio"],[data-act="chord-arpeggio"],[data-act="answer-audio"]',
    )
    .forEach((el) => {
      const notes = notesForButton(el),
        ready = piano.ready(notes),
        error = piano.failed(notes);
      el.disabled = !ready && !error;
      el.setAttribute("aria-busy", !ready && !error ? "true" : "false");
      if (!ready && !error) preparing = true;
      if (error) failed = true;
      el.title = ready
        ? "钢琴已准备好，点击即播放"
        : error
          ? "采样未加载成功，点击重试"
          : "正在提前准备钢琴采样";
    });
  document.querySelectorAll("[data-audio-status]").forEach((el) => {
    el.hidden = !(audioStatus === "playing" || failed || preparing);
    el.textContent =
      audioStatus === "playing"
        ? "播放中"
        : failed
          ? "加载失败，请重试"
          : preparing
            ? "准备中…"
            : "";
  });
  document
    .querySelectorAll(".waveform")
    .forEach((el) =>
      el.classList.toggle("is-playing", audioStatus === "playing"),
    );
  if (audioStatus === "error") toast(audioMessage || "无法加载音频，请重试");
}
function clearNoteHighlight() {
  cancelAnimationFrame(highlightFrame);
  highlightFrame = 0;
  highlightedNotes.forEach((n) =>
    n.classList.remove("is-playing", "is-resting"),
  );
  highlightedNotes = [];
}
function highlightPlayback(el, q = null) {
  if (!el) return;
  clearNoteHighlight();
  if (el.matches(".compare-row:not(.solution)")) return;
  const scope =
    el.closest(".q-card") || el.closest(".card") || el.closest(".view-lesson");
  if (!scope) return;
  const hasOptions = q?.optionScores || q?.optionRhythms;
  const notes = [
    ...scope.querySelectorAll(
      hasOptions
        ? ".option.correct .score-note,.answer-detail .score-note"
        : ".score-note",
    ),
  ];
  const events = [
    ...scope.querySelectorAll(
      hasOptions
        ? ".option.correct .rhythm-event,.answer-detail .rhythm-event"
        : ".rhythm-event",
    ),
  ];
  if (!notes.length && !events.length) return;
  const token = piano.serial;
  highlightedNotes = [...notes, ...events];
  const paint = () => {
    if (!scope.isConnected || token !== piano.serial || !piano.playing) {
      clearNoteHighlight();
      return;
    }
    const active = piano.activeNoteIndices();
    notes.forEach((n) => {
      const i = Number(n.dataset.noteIndex);
      n.classList.toggle(
        "is-playing",
        active.includes(i) &&
          Number(n.dataset.midi) === piano.visual?.notes?.[i],
      );
    });
    const activeEvents = piano.activeEventIndices();
    events.forEach((n) => {
      const e = activeEvents.find(
        (e) => e.index === Number(n.dataset.eventIndex),
      );
      n.classList.toggle("is-playing", !!e && !e.rest);
      n.classList.toggle("is-resting", !!e && e.rest);
    });
    highlightFrame = requestAnimationFrame(paint);
  };
  paint();
}
function playQuestion(q, modeOverride, el) {
  const played = q.sequence
    ? piano.playSequence(q.sequence, db.settings.bpm || 80, 2)
    : piano.play(
        q.notes.map((n) => n.midi),
        modeOverride || q.mode,
      );
  if (played) highlightPlayback(el, q);
  return played;
}

function answerAudio(q, index = null) {
  if (!q.notes.length) return "";
  const target = index === null ? "" : ` data-index="${index}"`;
  const controls = q.chord
    ? [
        ["harmonic", "同时听"],
        ["up", "逐音听"],
      ]
    : [["", q.sequence ? "重听整段" : "整段重听"]];
  return `<div class="answer-audio" role="group" aria-label="答案音频对照">${controls.map(([mode, text]) => `<button class="secondary" data-act="answer-audio" data-mode="${mode}"${target}>${icon("play")}${text}</button>`).join("")}</div><p class="audio-state" data-audio-status aria-live="polite"></p>`;
}
function audioControls() {
  return `<div class="rhythm-controls"><span>2拍预备</span><label>速度 <select aria-label="播放速度" data-setting="bpm">${[60, 70, 80, 90, 100, 120].map((v) => `<option value="${v}" ${(db.settings.bpm || 80) === v ? "selected" : ""}>${v} BPM</option>`).join("")}</select></label></div>`;
}
function prepareScreenAudio() {
  const notes = [
    ...document.querySelectorAll(
      '[data-act="demo"],[data-act="play-q"],[data-act="review-audio"],[data-act="chord-arpeggio"],[data-act="answer-audio"]',
    ),
  ].flatMap(notesForButton);
  if (view === "quiz" && quiz && !quiz.finished) {
    for (const q of quiz.questions.slice(quiz.index, quiz.index + 3))
      notes.push(...q.notes.map((n) => n.midi));
  }
  if (notes.length) piano.prepare(notes).catch(() => {});
  updateAudio();
}

function save() {
  try {
    localStorage.setItem(STORE, JSON.stringify(db));
  } catch {
    toast("本机记录未能保存，请检查浏览器存储设置");
  }
}
function toast(t) {
  const el = document.querySelector("#toast");
  el.textContent = t;
  el.style.display = "block";
  clearTimeout(window.toastTimer);
  window.toastTimer = setTimeout(() => (el.style.display = "none"), 2800);
}
// Material Symbols Rounded, Google (Apache 2.0); musical sharp/forte from Bravura (OFL).
const ICONS = {
  home: '<g transform="translate(0 24) scale(.025)"><path d="M260-320q47 0 91.5 10.5T440-278v-394q-41-24-87-36t-93-12q-36 0-71.5 7T120-692v396q35-12 69.5-18t70.5-6Zm260 42q44-21 88.5-31.5T700-320q36 0 70.5 6t69.5 18v-396q-33-14-68.5-21t-71.5-7q-47 0-93 12t-87 36v394Zm-40 97q-14 0-26.5-3.5T430-194q-39-23-82-34.5T260-240q-42 0-82.5 11T100-198q-21 11-40.5-1T40-234v-482q0-11 5.5-21T62-752q46-24 96-36t102-12q58 0 113.5 15T480-740q51-30 106.5-45T700-800q52 0 102 12t96 36q11 5 16.5 15t5.5 21v482q0 23-19.5 35t-40.5 1q-37-20-77.5-31T700-240q-45 0-88 11.5T530-194q-11 6-23.5 9.5T480-181ZM280-494Zm280-115q0-9 6.5-18.5T581-640q29-10 58-15t61-5q20 0 39.5 2.5T778-651q9 2 15.5 10t6.5 18q0 17-11 25t-28 4q-14-3-29.5-4.5T700-600q-26 0-51 5t-48 13q-18 7-29.5-1T560-609Zm0 220q0-9 6.5-18.5T581-420q29-10 58-15t61-5q20 0 39.5 2.5T778-431q9 2 15.5 10t6.5 18q0 17-11 25t-28 4q-14-3-29.5-4.5T700-380q-26 0-51 4.5T601-363q-18 7-29.5-.5T560-389Zm0-110q0-9 6.5-18.5T581-530q29-10 58-15t61-5q20 0 39.5 2.5T778-541q9 2 15.5 10t6.5 18q0 17-11 25t-28 4q-14-3-29.5-4.5T700-490q-26 0-51 5t-48 13q-18 7-29.5-1T560-499Z"/></g>',
  home_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M520-278q44-21 88.5-31.5T700-320q36 0 70.5 6t69.5 18v-396q-33-14-68.5-21t-71.5-7q-47 0-93 12t-87 36v394Zm-40 97q-14 0-26.5-3.5T430-194q-39-23-82-34.5T260-240q-42 0-82.5 11T100-198q-21 11-40.5-1T40-234v-482q0-11 5.5-21T62-752q47-23 96.5-35.5T260-800q58 0 113.5 15T480-740q51-30 106.5-45T700-800q52 0 101.5 12.5T898-752q11 5 16.5 15t5.5 21v482q0 23-19.5 35t-40.5 1q-37-20-77.5-31T700-240q-45 0-88 11.5T530-194q-11 6-23.5 9.5T480-181Zm80-428q0-9 6.5-18.5T581-640q29-10 58-15t61-5q20 0 39.5 2.5T778-651q9 2 15.5 10t6.5 18q0 17-11 25t-28 4q-14-3-29.5-4.5T700-600q-26 0-51 5t-48 13q-18 7-29.5-1T560-609Zm0 220q0-9 6.5-18.5T581-420q29-10 58-15t61-5q20 0 39.5 2.5T778-431q9 2 15.5 10t6.5 18q0 17-11 25t-28 4q-14-3-29.5-4.5T700-380q-26 0-51 4.5T601-363q-18 7-29.5-.5T560-389Zm0-110q0-9 6.5-18.5T581-530q29-10 58-15t61-5q20 0 39.5 2.5T778-541q9 2 15.5 10t6.5 18q0 17-11 25t-28 4q-14-3-29.5-4.5T700-490q-26 0-51 5t-48 13q-18 7-29.5-1T560-499Z"/></g>',
  practice:
    '<g transform="translate(0 24) scale(.025)"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h261q20 0 30 12.5t10 27.5q0 15-10.5 27.5T460-760H200v560h560v-261q0-20 12.5-30t27.5-10q15 0 27.5 10t12.5 30v261q0 33-23.5 56.5T760-120H200Zm280-360Zm-120 80v-97q0-16 6-30.5t17-25.5l344-344q12-12 27-18t30-6q16 0 30.5 6t26.5 18l56 57q11 12 17 26.5t6 29.5q0 15-5.5 29.5T897-728L553-384q-11 11-25.5 17.5T497-360h-97q-17 0-28.5-11.5T360-400Zm481-384-56-56 56 56ZM440-440h56l232-232-28-28-29-28-231 231v57Zm260-260-29-28 29 28 28 28-28-28Z"/></g>',
  practice_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M400-360q-17 0-28.5-11.5T360-400v-97q0-16 6-30.5t17-25.5l344-344q12-12 27-18t30-6q16 0 30.5 6t26.5 18l56 57q11 12 17 26.5t6 29.5q0 15-5.5 29.5T897-728L553-384q-11 11-25.5 17.5T497-360h-97Zm384-368 57-56-56-56-57 56 56 56ZM200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h260q14 0 23 7t14 18q5 11 3.5 22T489-772L303-586q-11 11-17 25.5t-6 30.5v170q0 33 23.5 56.5T360-280h169q16 0 30.5-6t25.5-17l187-187q10-10 21-11.5t22 3.5q11 5 18 14t7 23v261q0 33-23.5 56.5T760-120H200Z"/></g>',
  person:
    '<g transform="translate(0 24) scale(.025)"><path d="M480-480q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47ZM160-240v-32q0-34 17.5-62.5T224-378q62-31 126-46.5T480-440q66 0 130 15.5T736-378q29 15 46.5 43.5T800-272v32q0 33-23.5 56.5T720-160H240q-33 0-56.5-23.5T160-240Zm80 0h480v-32q0-11-5.5-20T700-306q-54-27-109-40.5T480-360q-56 0-111 13.5T260-306q-9 5-14.5 14t-5.5 20v32Zm240-320q33 0 56.5-23.5T560-640q0-33-23.5-56.5T480-720q-33 0-56.5 23.5T400-640q0 33 23.5 56.5T480-560Zm0-80Zm0 400Z"/></g>',
  person_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M480-480q-66 0-113-47t-47-113q0-66 47-113t113-47q66 0 113 47t47 113q0 66-47 113t-113 47ZM160-240v-32q0-34 17.5-62.5T224-378q62-31 126-46.5T480-440q66 0 130 15.5T736-378q29 15 46.5 43.5T800-272v32q0 33-23.5 56.5T720-160H240q-33 0-56.5-23.5T160-240Z"/></g>',
  back: '<g transform="translate(0 24) scale(.025)"><path d="m313-440 196 196q12 12 11.5 28T508-188q-12 11-28 11.5T452-188L188-452q-6-6-8.5-13t-2.5-15q0-8 2.5-15t8.5-13l264-264q11-11 27.5-11t28.5 11q12 12 12 28.5T508-715L313-520h447q17 0 28.5 11.5T800-480q0 17-11.5 28.5T760-440H313Z"/></g>',
  back_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="m313-440 196 196q12 12 11.5 28T508-188q-12 11-28 11.5T452-188L188-452q-6-6-8.5-13t-2.5-15q0-8 2.5-15t8.5-13l264-264q11-11 27.5-11t28.5 11q12 12 12 28.5T508-715L313-520h447q17 0 28.5 11.5T800-480q0 17-11.5 28.5T760-440H313Z"/></g>',
  chevron:
    '<g transform="translate(0 24) scale(.025)"><path d="M504-480 348-636q-11-11-11-28t11-28q11-11 28-11t28 11l184 184q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L404-268q-11 11-28 11t-28-11q-11-11-11-28t11-28l156-156Z"/></g>',
  chevron_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M504-480 348-636q-11-11-11-28t11-28q11-11 28-11t28 11l184 184q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L404-268q-11 11-28 11t-28-11q-11-11-11-28t11-28l156-156Z"/></g>',
  arrow:
    '<g transform="translate(0 24) scale(.025)"><path d="M647-440H200q-17 0-28.5-11.5T160-480q0-17 11.5-28.5T200-520h447L451-716q-12-12-11.5-28t12.5-28q12-11 28-11.5t28 11.5l264 264q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L508-188q-11 11-27.5 11T452-188q-12-12-12-28.5t12-28.5l195-195Z"/></g>',
  arrow_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M647-440H200q-17 0-28.5-11.5T160-480q0-17 11.5-28.5T200-520h447L451-716q-12-12-11.5-28t12.5-28q12-11 28-11.5t28 11.5l264 264q6 6 8.5 13t2.5 15q0 8-2.5 15t-8.5 13L508-188q-11 11-27.5 11T452-188q-12-12-12-28.5t12-28.5l195-195Z"/></g>',
  sound:
    '<g transform="translate(0 24) scale(.025)"><path d="M400-120q-66 0-113-47t-47-113q0-66 47-113t113-47q23 0 42.5 5.5T480-418v-382q0-17 11.5-28.5T520-840h160q17 0 28.5 11.5T720-800v80q0 17-11.5 28.5T680-680H560v400q0 66-47 113t-113 47Z"/></g>',
  sound_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M400-120q-66 0-113-47t-47-113q0-66 47-113t113-47q23 0 42.5 5.5T480-418v-382q0-17 11.5-28.5T520-840h160q17 0 28.5 11.5T720-800v80q0 17-11.5 28.5T680-680H560v400q0 66-47 113t-113 47Z"/></g>',
  notation:
    '<g transform="translate(0 24) scale(.025)"><path d="M500-360q42 0 71-29t29-71v-220h80q17 0 28.5-11.5T720-720q0-17-11.5-28.5T680-760h-80q-17 0-28.5 11.5T560-720v180q-13-10-28-15t-32-5q-42 0-71 29t-29 71q0 42 29 71t71 29ZM320-240q-33 0-56.5-23.5T240-320v-480q0-33 23.5-56.5T320-880h480q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H320Zm0-80h480v-480H320v480ZM160-80q-33 0-56.5-23.5T80-160v-520q0-17 11.5-28.5T120-720q17 0 28.5 11.5T160-680v520h520q17 0 28.5 11.5T720-120q0 17-11.5 28.5T680-80H160Zm160-720v480-480Z"/></g>',
  notation_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M500-360q42 0 71-29t29-71v-220h80q17 0 28.5-11.5T720-720q0-17-11.5-28.5T680-760h-80q-17 0-28.5 11.5T560-720v180q-13-10-28-15t-32-5q-42 0-71 29t-29 71q0 42 29 71t71 29ZM320-240q-33 0-56.5-23.5T240-320v-480q0-33 23.5-56.5T320-880h480q33 0 56.5 23.5T880-800v480q0 33-23.5 56.5T800-240H320ZM160-80q-33 0-56.5-23.5T80-160v-520q0-17 11.5-28.5T120-720q17 0 28.5 11.5T160-680v520h520q17 0 28.5 11.5T720-120q0 17-11.5 28.5T680-80H160Z"/></g>',
  interval:
    '<g transform="translate(0 24) scale(.025)"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm0-80h130v-180h-10q-17 0-28.5-11.5T280-420v-340h-80v560Zm430 0h130v-560h-80v340q0 17-11.5 28.5T640-380h-10v180Zm-240 0h180v-180h-10q-17 0-28.5-11.5T520-420v-340h-80v340q0 17-11.5 28.5T400-380h-10v180Z"/></g>',
  interval_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M200-120q-33 0-56.5-23.5T120-200v-560q0-33 23.5-56.5T200-840h560q33 0 56.5 23.5T840-760v560q0 33-23.5 56.5T760-120H200Zm0-80h130v-180h-10q-17 0-28.5-11.5T280-420v-340h-80v560Zm430 0h130v-560h-80v340q0 17-11.5 28.5T640-380h-10v180Zm-240 0h180v-180h-10q-17 0-28.5-11.5T520-420v-340h-80v340q0 17-11.5 28.5T400-380h-10v180Z"/></g>',
  wrong:
    '<g transform="translate(0 24) scale(.025)"><path d="m438-513-29-29q-12-11-28-11t-28 12q-12 12-12 28t12 28l56 57q12 12 28.5 12t28.5-12l141-142q12-12 12-28t-12-28q-12-12-28-12t-28 12L438-513Zm42 273-168 72q-40 17-76-6.5T200-241v-519q0-33 23.5-56.5T280-840h400q33 0 56.5 23.5T760-760v519q0 43-36 66.5t-76 6.5l-168-72Zm0-88 200 86v-518H280v518l200-86Zm0-432H280h400-200Z"/></g>',
  wrong_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="m438-513-29-29q-12-11-28-11t-28 12q-12 12-12 28t12 28l56 57q12 12 28.5 12t28.5-12l141-142q12-12 12-28t-12-28q-12-12-28-12t-28 12L438-513Zm42 273-168 72q-40 17-76-6.5T200-241v-519q0-33 23.5-56.5T280-840h400q33 0 56.5 23.5T760-760v519q0 43-36 66.5t-76 6.5l-168-72Z"/></g>',
  history:
    '<g transform="translate(0 24) scale(.025)"><path d="M480-120q-126 0-223-76.5T131-392q-4-15 6-27.5t27-14.5q16-2 29 6t18 24q24 90 99 147t170 57q117 0 198.5-81.5T760-480q0-117-81.5-198.5T480-760q-69 0-129 32t-101 88h70q17 0 28.5 11.5T360-600q0 17-11.5 28.5T320-560H160q-17 0-28.5-11.5T120-600v-160q0-17 11.5-28.5T160-800q17 0 28.5 11.5T200-760v54q51-64 124.5-99T480-840q75 0 140.5 28.5t114 77q48.5 48.5 77 114T840-480q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-120Zm40-376 100 100q11 11 11 28t-11 28q-11 11-28 11t-28-11L452-452q-6-6-9-13.5t-3-15.5v-159q0-17 11.5-28.5T480-680q17 0 28.5 11.5T520-640v144Z"/></g>',
  history_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M480-120q-126 0-223-76.5T131-392q-4-15 6-27.5t27-14.5q16-2 29 6t18 24q24 90 99 147t170 57q117 0 198.5-81.5T760-480q0-117-81.5-198.5T480-760q-69 0-129 32t-101 88h70q17 0 28.5 11.5T360-600q0 17-11.5 28.5T320-560H160q-17 0-28.5-11.5T120-600v-160q0-17 11.5-28.5T160-800q17 0 28.5 11.5T200-760v54q51-64 124.5-99T480-840q75 0 140.5 28.5t114 77q48.5 48.5 77 114T840-480q0 75-28.5 140.5t-77 114q-48.5 48.5-114 77T480-120Zm40-376 100 100q11 11 11 28t-11 28q-11 11-28 11t-28-11L452-452q-6-6-9-13.5t-3-15.5v-159q0-17 11.5-28.5T480-680q17 0 28.5 11.5T520-640v144Z"/></g>',
  volume:
    '<g transform="translate(0 24) scale(.025)"><path d="M760-481q0-83-44-151.5T598-735q-15-7-22-21.5t-2-29.5q6-16 21.5-23t31.5 0q97 43 155 131.5T840-481q0 108-58 196.5T627-153q-16 7-31.5 0T574-176q-5-15 2-29.5t22-21.5q74-34 118-102.5T760-481ZM280-360H160q-17 0-28.5-11.5T120-400v-160q0-17 11.5-28.5T160-600h120l132-132q19-19 43.5-8.5T480-703v446q0 27-24.5 37.5T412-228L280-360Zm380-120q0 42-19 79.5T591-339q-10 6-20.5.5T560-356v-250q0-12 10.5-17.5t20.5.5q31 25 50 63t19 80ZM400-606l-86 86H200v80h114l86 86v-252ZM300-480Z"/></g>',
  volume_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M760-481q0-83-44-151.5T598-735q-15-7-22-21.5t-2-29.5q6-16 21.5-23t31.5 0q97 43 155 131.5T840-481q0 108-58 196.5T627-153q-16 7-31.5 0T574-176q-5-15 2-29.5t22-21.5q74-34 118-102.5T760-481ZM280-360H160q-17 0-28.5-11.5T120-400v-160q0-17 11.5-28.5T160-600h120l132-132q19-19 43.5-8.5T480-703v446q0 27-24.5 37.5T412-228L280-360Zm380-120q0 42-19 79.5T591-339q-10 6-20.5.5T560-356v-250q0-12 10.5-17.5t20.5.5q31 25 50 63t19 80Z"/></g>',
  help: '<g transform="translate(0 24) scale(.025)"><path d="M478-240q21 0 35.5-14.5T528-290q0-21-14.5-35.5T478-340q-21 0-35.5 14.5T428-290q0 21 14.5 35.5T478-240Zm2 160q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Zm4-172q25 0 43.5 16t18.5 40q0 22-13.5 39T502-525q-23 20-40.5 44T444-427q0 14 10.5 23.5T479-394q15 0 25.5-10t13.5-25q4-21 18-37.5t30-31.5q23-22 39.5-48t16.5-58q0-51-41.5-83.5T484-720q-38 0-72.5 16T359-655q-7 12-4.5 25.5T368-609q14 8 29 5t25-17q11-15 27.5-23t34.5-8Z"/></g>',
  help_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M478-240q21 0 35.5-14.5T528-290q0-21-14.5-35.5T478-340q-21 0-35.5 14.5T428-290q0 21 14.5 35.5T478-240Zm2 160q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm4-572q25 0 43.5 16t18.5 40q0 22-13.5 39T502-525q-23 20-40.5 44T444-427q0 14 10.5 23.5T479-394q15 0 25.5-10t13.5-25q4-21 18-37.5t30-31.5q23-22 39.5-48t16.5-58q0-51-41.5-83.5T484-720q-38 0-72.5 16T359-655q-7 12-4.5 25.5T368-609q14 8 29 5t25-17q11-15 27.5-23t34.5-8Z"/></g>',
  info: '<g transform="translate(0 24) scale(.025)"><path d="M480-280q17 0 28.5-11.5T520-320v-160q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480v160q0 17 11.5 28.5T480-280Zm0-320q17 0 28.5-11.5T520-640q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640q0 17 11.5 28.5T480-600Zm0 520q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Zm0-80q134 0 227-93t93-227q0-134-93-227t-227-93q-134 0-227 93t-93 227q0 134 93 227t227 93Zm0-320Z"/></g>',
  info_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M480-280q17 0 28.5-11.5T520-320v-160q0-17-11.5-28.5T480-520q-17 0-28.5 11.5T440-480v160q0 17 11.5 28.5T480-280Zm0-320q17 0 28.5-11.5T520-640q0-17-11.5-28.5T480-680q-17 0-28.5 11.5T440-640q0 17 11.5 28.5T480-600Zm0 520q-83 0-156-31.5T197-197q-54-54-85.5-127T80-480q0-83 31.5-156T197-763q54-54 127-85.5T480-880q83 0 156 31.5T763-763q54 54 85.5 127T880-480q0 83-31.5 156T763-197q-54 54-127 85.5T480-80Z"/></g>',
  check:
    '<g transform="translate(0 24) scale(.025)"><path d="m382-354 339-339q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z"/></g>',
  check_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="m382-354 339-339q12-12 28-12t28 12q12 12 12 28.5T777-636L410-268q-12 12-28 12t-28-12L182-440q-12-12-11.5-28.5T183-497q12-12 28.5-12t28.5 12l142 143Z"/></g>',
  play: '<g transform="translate(0 24) scale(.025)"><path d="M320-273v-414q0-17 12-28.5t28-11.5q5 0 10.5 1.5T381-721l326 207q9 6 13.5 15t4.5 19q0 10-4.5 19T707-446L381-239q-5 3-10.5 4.5T360-233q-16 0-28-11.5T320-273Zm80-207Zm0 134 210-134-210-134v268Z"/></g>',
  play_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M320-273v-414q0-17 12-28.5t28-11.5q5 0 10.5 1.5T381-721l326 207q9 6 13.5 15t4.5 19q0 10-4.5 19T707-446L381-239q-5 3-10.5 4.5T360-233q-16 0-28-11.5T320-273Z"/></g>',
  grid: '<g transform="translate(0 24) scale(.025)"><path d="M200-520q-33 0-56.5-23.5T120-600v-160q0-33 23.5-56.5T200-840h160q33 0 56.5 23.5T440-760v160q0 33-23.5 56.5T360-520H200Zm0 400q-33 0-56.5-23.5T120-200v-160q0-33 23.5-56.5T200-440h160q33 0 56.5 23.5T440-360v160q0 33-23.5 56.5T360-120H200Zm400-400q-33 0-56.5-23.5T520-600v-160q0-33 23.5-56.5T600-840h160q33 0 56.5 23.5T840-760v160q0 33-23.5 56.5T760-520H600Zm0 400q-33 0-56.5-23.5T520-200v-160q0-33 23.5-56.5T600-440h160q33 0 56.5 23.5T840-360v160q0 33-23.5 56.5T760-120H600ZM200-600h160v-160H200v160Zm400 0h160v-160H600v160Zm0 400h160v-160H600v160Zm-400 0h160v-160H200v160Zm400-400Zm0 240Zm-240 0Zm0-240Z"/></g>',
  grid_filled:
    '<g transform="translate(0 24) scale(.025)"><path d="M200-520q-33 0-56.5-23.5T120-600v-160q0-33 23.5-56.5T200-840h160q33 0 56.5 23.5T440-760v160q0 33-23.5 56.5T360-520H200Zm0 400q-33 0-56.5-23.5T120-200v-160q0-33 23.5-56.5T200-440h160q33 0 56.5 23.5T440-360v160q0 33-23.5 56.5T360-120H200Zm400-400q-33 0-56.5-23.5T520-600v-160q0-33 23.5-56.5T600-840h160q33 0 56.5 23.5T840-760v160q0 33-23.5 56.5T760-520H600Zm0 400q-33 0-56.5-23.5T520-200v-160q0-33 23.5-56.5T600-440h160q33 0 56.5 23.5T840-360v160q0 33-23.5 56.5T760-120H600Z"/></g>',
  keys: '<g transform="translate(7.89756 12.03295) scale(0.032951 -0.032951)"><path d="M237 118C244 121 249 129 249 135V206C249 211 246 214 242 214C240 214 239 214 237 213C237 213 217 205 212 204C205 204 198 209 198 217V339C198 345 192 350 184 350C174 350 168 345 168 339V209C167 199 164 186 155 180C143 173 109 159 92 155C83 155 80 167 80 175V295C80 301 73 306 66 306C56 306 50 301 50 295V160C50 146 44 136 38 133C32 130 12 122 12 122C5 120 0 112 0 106V35C0 29 3 26 8 26C9 26 11 27 12 27C12 27 27 33 34 37C35 37 36 38 37 38C44 38 50 28 50 20V-79C50 -90 45 -99 39 -102C33 -104 12 -113 12 -113C5 -115 0 -123 0 -129V-200C0 -206 3 -209 8 -209C9 -209 11 -208 12 -208C12 -208 26 -202 35 -199C36 -198 37 -198 38 -198C45 -198 50 -209 50 -214V-337C50 -343 56 -348 63 -348C73 -348 80 -343 80 -337V-198C80 -185 85 -178 90 -176L151 -151C152 -151 154 -150 155 -150C163 -150 168 -162 168 -168V-293C168 -299 174 -304 181 -304C192 -304 198 -299 198 -293V-151C198 -143 202 -131 209 -128C216 -125 237 -117 237 -117C244 -114 249 -106 249 -100V-29C249 -24 246 -21 242 -21C240 -21 239 -21 237 -22L211 -32C205 -32 198 -26 198 -14V79C198 86 203 105 211 108ZM168 -45C162 -65 115 -85 92 -85C86 -85 81 -83 80 -80C78 -76 77 -54 77 -30C77 1 78 36 80 44C82 61 128 82 153 82C160 82 166 80 168 76C170 71 172 46 172 19C172 -8 170 -36 168 -45Z"/></g>',
  terms:
    '<g transform="translate(7.88423 17.38926) scale(0.036913 -0.036913)"><path d="M16 264C5 264 0 259 0 248C0 238 5 233 15 233H73C79 233 81 233 81 229C81 227 80 224 79 219L16 0C-12 -98 -30 -130 -70 -130C-83 -130 -88 -126 -88 -121C-88 -113 -79 -118 -64 -108C-52 -100 -44 -87 -44 -71C-44 -45 -62 -30 -89 -30C-119 -30 -141 -54 -141 -85C-141 -129 -108 -152 -66 -152C10 -152 57 -101 112 12C141 73 163 135 187 219C187 220 188 221 188 222C188 224 196 233 201 233H266C277 233 282 238 282 249C282 259 277 264 267 264H207C200 264 197 264 197 269C197 272 198 275 199 281C219 368 241 421 291 421C299 421 307 419 307 413C307 407 302 408 291 403C278 397 270 383 270 365C270 337 290 323 315 323C341 323 364 340 364 377C364 414 341 444 278 444C181 444 127 375 94 279C89 264 88 264 74 264Z"/></g>',
};
const icon = (name, cls = "", filled = false) =>
  `<svg class="ui-icon ${cls}" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" stroke="none" aria-hidden="true" focusable="false">${ICONS[filled ? name + "_filled" : name] || ICONS[name] || ICONS.notation}</svg>`;
const nav = () =>
  `<nav class="nav" aria-label="主导航">${[
    ["home", "学习", "home"],
    ["practice", "练习", "practice"],
    ["mine", "我的", "person"],
  ]
    .map(
      ([id, t, ic]) =>
        `<button data-act="go" data-view="${id}" class="${view === id ? "active" : ""}" ${view === id ? 'aria-current="page"' : ""}><span class="nav-indicator">${icon(ic, "", view === id)}</span><span class="nav-label">${t}</span></button>`,
    )
    .join("")}</nav>`;
const levelTitle = () => LEVELS.find((l) => l.id === db.level).title;
const levelSwitch = () =>
  `<div class="level-switch" role="group" aria-label="学习级别">${LEVELS.map((l) => `<button data-act="level" data-level="${l.id}" class="${db.level === l.id ? "active" : ""}" aria-pressed="${db.level === l.id}">${l.label}</button>`).join("")}</div>`;
const scopedWrong = () =>
  db.wrong.filter(
    (q) => recordFilter === "all" || levelOf(q.skill) === recordFilter,
  );
const recordChips = () =>
  `<div class="record-filters chips" role="group" aria-label="记录级别">${[["all", "全部"], ...LEVELS.map((l) => [l.id, l.title])].map(([id, t]) => `<button class="chip ${recordFilter === id ? "active" : ""}" data-act="record-filter" data-filter="${id}" aria-pressed="${recordFilter === id}">${t}</button>`).join("")}</div>`;
const skillInfo = (id) => SKILLS.find((x) => x.id === id);
const backHead = (title, action = "go", to = "home") =>
  `<header class="back-head"><button class="icon-button back" data-act="${action}" data-view="${to}" aria-label="返回">${icon("back")}</button><h2>${title}</h2><span class="appbar-space"></span></header>`;
function go(next) {
  piano.stop();
  view = next;
  render();
  window.scrollTo(0, 0);
}
function statsFor(id) {
  const a = db.attempts.filter((x) => !id || x.skill === id).slice(-20);
  return {
    n: a.length,
    accuracy: a.length
      ? Math.round((a.filter((x) => x.correct).length / a.length) * 100)
      : 0,
  };
}
function skillCard(s) {
  const a = statsFor(s.id);
  return `<button class="skill-card" data-act="lesson" data-skill="${s.id}"><span class="row-icon">${icon(groupFor(s.id).icon && levelOf(s.id) !== "primary" ? groupFor(s.id).icon : groupFor(s.id).id)}</span><div class="row-copy"><h3>${s.title}</h3>${a.n ? `<span class="tiny">最近正确率 ${a.accuracy}%</span>` : ""}</div>${icon("chevron", "row-chevron")}</button>`;
}
function home() {
  const active = db.active;
  const focus = active ? null : recommend(db);
  const next = skillInfo(focus?.id || nextSkill());
  const current = active?.questions[active.index]?.skill || next.id,
    currentGroup = groupFor(current);
  const done = active
    ? Object.values(active.answers).filter((x) => x.checked).length
    : currentGroup.skills.filter((id) => db.completedLessons.includes(id))
        .length;
  const total = active ? active.questions.length : currentGroup.skills.length;
  const openGroup = openChapters[db.level] ?? currentGroup.id;
  return `<div class="page-heading"><h1 class="page-title">学习</h1>${levelSwitch()}</div>
 ${
   focus
     ? focusCard(focus)
     : `<section class="continue-card" aria-label="${active ? "继续学习" : "推荐学习"}">
  <div class="continue-copy"><div class="continue-kicker">${active ? "继续学习" : currentGroup.title}</div><h2>${active ? active.label : next.title}</h2><div class="continue-meta">${done} / ${total}${active ? " 题" : " 项已练"}</div></div>
  <button class="primary" data-act="${active ? "resume" : "lesson"}" ${!active ? `data-skill="${next.id}"` : ""}>${active ? "继续学习" : "开始学习"}</button>
  <div class="continue-progress module-progress" role="progressbar" aria-label="${active ? "本次练习进度" : "本章已练专项"}" aria-valuemin="0" aria-valuemax="${total}" aria-valuenow="${done}"><i style="width:${(done / total) * 100}%"></i></div>
 </section>`
 }
 <div class="section-head"><h2>学习内容</h2></div><div class="chapter-list">${GROUPS.map(
   (g) => {
     const done = g.skills.filter((id) =>
       db.completedLessons.includes(id),
     ).length;
     return `<details class="chapter" data-chapter="${g.id}" ${g.id === openGroup ? "open" : ""}>
   <summary><div class="chapter-heading"><h3>${g.title}</h3><div class="module-progress" role="progressbar" aria-label="${g.title}已练专项" aria-valuemin="0" aria-valuemax="${g.skills.length}" aria-valuenow="${done}"><i style="width:${(done / g.skills.length) * 100}%"></i></div></div>${icon("chevron", "chapter-chevron")}</summary>
   <div class="chapter-lessons">${g.skills
     .map((id) => {
       const currentItem = id === current;
       return `<button class="chapter-lesson ${currentItem ? "current" : ""}" data-act="lesson" data-skill="${id}" ${currentItem ? 'aria-current="step"' : ""}><span>${skillInfo(id).title}</span>${db.focus?.[id] ? '<span class="focus-tag">再练</span>' : db.completedLessons.includes(id) ? icon("check", "lesson-check") : ""}</button>`;
     })
     .join(
       "",
     )}<button class="chapter-overview" data-act="module" data-group="${g.id}">本章练习</button></div>
  </details>`;
   },
 ).join("")}</div>`;
}
function modulePage() {
  const g = ALL_GROUPS.find((x) => x.id === group);
  return `${backHead(g.title)}<div class="skill-grid">${g.skills.map((id) => skillCard(skillInfo(id))).join("")}</div><div class="bottom-actions"><button class="secondary" data-act="group-practice" data-group="${group}">专项练习</button><button class="primary" data-act="module-mixed" data-group="${group}">综合练习 · 10题</button></div>`;
}
function nextSkill() {
  const skills = GROUPS.flatMap((g) => g.skills);
  const fresh = skills.find((id) => !db.completedLessons.includes(id));
  if (fresh) return fresh;
  const scores = skills.map((id) => ({ id, ...statsFor(id) }));
  return scores.sort((a, b) => a.accuracy - b.accuracy || a.n - b.n)[0].id;
}
function example(spec, root = note(28), opts = {}) {
  return staff(interval(root, spec), { label: true, highlight: true, ...opts });
}
function lesson() {
  const s = skillInfo(skill);
  if (isNewSkill(skill))
    return `${backHead(s.title, "go", "module")}${skill.startsWith("b-") && ["b-rhythm", "b-triplets"].includes(groupFor(skill).id) ? audioControls() : ""}${newLesson(skill).replaceAll("▶ ", icon("play") + " ")}<p class="audio-state" data-audio-status aria-live="polite"></p><div class="bottom-actions"><button class="secondary" data-act="module" data-group="${groupFor(skill).id}">返回模块</button><button class="primary" data-act="configure" data-skill="${skill}">开始练习</button></div>`;
  let content = "";
  if (skill === "steps")
    content = `<p class="lesson-text">钢琴上<strong>相邻的两个琴键</strong>（包含黑键）相距一个半音。两个半音组成一个全音。E—F、B—C 虽然都是相邻白键，但中间没有黑键，相距半音。</p><div class="compare"><div class="card"><h3>E—F · 半音</h3>${example(INTERVALS[1], note(30), { id: "step-half" })}<p>相距 1 个半音</p><button class="secondary" data-act="demo" data-notes="64,65">${icon("play")} 听半音</button></div><div class="card"><h3>C—D · 全音</h3>${example(INTERVALS[2], note(28), { id: "step-whole" })}<p>相距 2 个半音</p><button class="secondary" data-act="demo" data-notes="60,62">${icon("play")} 听全音</button></div></div><div class="rule">不要只数白键；相邻白键之间可能是全音，也可能是半音。</div>`;
  else if (skill === "thirds")
    content = `<p class="lesson-text">先固定起音 C，比较 C—E♭ 和 C—E。它们都跨三个音名字母，都是三度；<strong>小三度含3个半音，大三度含4个半音。</strong></p><div class="compare"><div class="card"><h3>小三度</h3>${example(INTERVALS[3], note(28), { id: "third-small" })}<p>3个半音 · C—E♭</p><button class="secondary" data-act="demo" data-notes="60,63">${icon("play")} 听小三度</button></div><div class="card"><h3>大三度</h3>${example(INTERVALS[4], note(28), { id: "third-large" })}<p>4个半音 · C—E</p><button class="secondary" data-act="demo" data-notes="60,64">${icon("play")} 听大三度</button></div></div><div class="card"><h3>再听一次，比较距离</h3><p>交替播放“小三度 → 大三度”，关注第二个音相对起音的位置。</p><button class="secondary" data-act="demo" data-notes="60,63,60,64">${icon("play")} 连续对比</button></div><div class="rule">先练同一根音，分清后再换根音。不要仅凭“快乐／悲伤”判断，听清音高距离更可靠。</div>`;
  else if (skill === "read")
    content = `<p class="lesson-text">判断音程要分两步：<strong>先数音名字母确定度数，再数半音判断性质。</strong>数度数时，起音和终音都包括在内。</p><div class="card">${example(INTERVALS[4], note(28), { id: "read-example" })}<h3>C—E：为什么是大三度？</h3><p>① C、D、E，共三个音名 → 三度。<br>② C—C♯—D—D♯—E，共四个半音 → 大三度。</p><button class="secondary" data-act="demo" data-notes="60,64">${icon("play")} 听这个音程</button></div><div class="rule">升降号改变半音距离，但不改变音名字母的数量。例如 C—E♭ 仍是三度，性质变为小三度。</div><div class="grid-lesson">${referenceCard("纯音程", "纯一度 0 · 纯四度 5<br>纯五度 7 · 纯八度 12")}${referenceCard("大小音程", "小／大二度 1／2 · 小／大三度 3／4<br>小／大六度 8／9 · 小／大七度 10／11")}</div><p class="tiny">表内数字为半音数。进阶练习会加入增四度与减五度；两者均为6个半音，写法不同。</p>`;
  else if (skill === "ear")
    content = `<p class="lesson-text">先听熟纯四度和纯五度，再混合练二、三、六、七、八度。你可以选择<strong>上行、下行或同时发声</strong>，每次练习保持一种播放方式。</p><div class="compare"><div class="card"><h3>纯四度</h3>${example(INTERVALS[5], note(28), { id: "ear-fourth" })}<p>5个半音</p><button class="secondary" data-act="demo" data-notes="60,65">${icon("play")} 听纯四度</button></div><div class="card"><h3>纯五度</h3>${example(INTERVALS[8], note(28), { id: "ear-fifth" })}<p>7个半音</p><button class="secondary" data-act="demo" data-notes="60,67">${icon("play")} 听纯五度</button></div></div><div class="card"><h3>同时发声，也是一组音程</h3><p>旋律音程是先后发声，和声音程是同时发声。它们可以有相同的音高距离。</p><button class="secondary" data-act="demo" data-notes="60,67" data-mode="harmonic">${icon("play")} 听和声纯五度</button></div><div class="rule">听辨练习不包含增四度与减五度的二选一：十二平均律中，两者同为6个半音，仅靠声音不能确定谱面写法。</div>`;
  else
    content = `<p class="lesson-text">把低音移高一个八度，或把高音移低一个八度，两个音的位置就互换了，这叫<strong>音程转位</strong>。</p><div class="compare"><div class="card"><h3>原音程 · 大三度</h3>${example(INTERVALS[4], note(28), { id: "invert-before" })}<p>C4—E4</p><button class="secondary" data-act="demo" data-notes="60,64">${icon("play")} 听原音程</button></div><div class="card"><h3>转位后 · 小六度</h3>${staff([note(30), note(35)], { label: true, id: "invert-after" })}<p>E4—C5</p><button class="secondary" data-act="demo" data-notes="64,72">${icon("play")} 听转位后</button></div></div><div class="rule">度数相加等于9：三度 ↔ 六度，四度 ↔ 五度。<br>性质：大 ↔ 小，增 ↔ 减，纯 ↔ 纯。<br>半音数相加等于12。</div><p class="tiny">本阶段转位练习使用二度至七度，先掌握最常见的单音程转位。</p>`;
  return `${backHead(s.title)}${content}<p class="audio-state" data-audio-status aria-live="polite"></p><div class="bottom-actions"><button class="secondary" data-act="module" data-group="${groupFor(skill).id}">返回模块</button><button class="primary" data-act="configure" data-skill="${skill}">开始练习</button></div>`;
}
function referenceCard(t, c) {
  return `<div class="card"><h3>${t}</h3><p>${c}</p></div>`;
}
function selectPracticeSkill(id) {
  skill = id;
  mode = ["b-chord-ear", "a-seventh-ear"].includes(skill)
    ? preferences.chordMode
    : preferences.intervalMode;
}
function savePracticePreferences() {
  preferences.count = count;
  preferences.difficulty = difficulty;
  if (["b-chord-ear", "a-seventh-ear"].includes(skill))
    preferences.chordMode = mode;
  else if (["thirds", "ear"].includes(skill)) preferences.intervalMode = mode;
  db.settings.practice = { ...preferences };
  save();
}
function configurationFields() {
  const ear = ["thirds", "ear", "b-chord-ear", "a-seventh-ear"].includes(skill),
    chordEar = ["b-chord-ear", "a-seventh-ear"].includes(skill);
  return `<div class="configuration"><div class="field"><label>难度</label><div class="chips">${[
    [
      "basic",
      ["thirds", "b-chord-ear", "a-seventh-ear"].includes(skill)
        ? "固定根音 C"
        : "基础",
    ],
    [
      "varied",
      ["thirds", "b-chord-ear", "a-seventh-ear"].includes(skill)
        ? "变化根音"
        : "变化",
    ],
  ]
    .map(
      ([id, t]) =>
        `<button class="chip ${difficulty === id ? "active" : ""}" aria-pressed="${difficulty === id}" data-act="difficulty" data-value="${id}">${t}</button>`,
    )
    .join("")}</div></div>${
    ear
      ? `<div class="field"><label>听音方式</label><div class="chips">${(chordEar
          ? [
              ["harmonic", "同时弹响"],
              ["up", "逐音弹奏"],
            ]
          : [
              ["up", "上行"],
              ["down", "下行"],
              ["harmonic", "和声"],
            ]
        )
          .map(
            ([id, t]) =>
              `<button class="chip ${mode === id ? "active" : ""}" aria-pressed="${mode === id}" data-act="mode" data-value="${id}">${t}</button>`,
          )
          .join("")}</div></div>`
      : ""
  }<div class="field"><label>题量</label><div class="chips">${[5, 10, 15].map((n) => `<button class="chip ${count === n ? "active" : ""}" aria-pressed="${count === n}" data-act="count" data-value="${n}">${n}题</button>`).join("")}</div></div></div>`;
}
function configure() {
  return `${backHead(skillInfo(skill).title, "go", "practice")}${configurationFields()}<div class="bottom-actions"><button class="secondary" data-act="lesson" data-skill="${skill}">看讲解</button><button class="primary" data-act="start">开始练习</button></div>`;
}
function practice() {
  if (!GROUPS.some((g) => g.id === group)) group = GROUPS[0].id;
  const g = GROUPS.find((x) => x.id === group);
  if (!g.skills.includes(skill)) selectPracticeSkill(g.skills[0]);
  const active = db.active,
    answered = active
      ? Object.values(active.answers).filter((a) => a.checked).length
      : 0;
  const ear = ["thirds", "ear", "b-chord-ear", "a-seventh-ear"].includes(skill);
  const summary = `${count}题 · ${difficulty === "basic" ? "基础" : "变化"}${ear ? " · " + { up: ["b-chord-ear", "a-seventh-ear"].includes(skill) ? "逐音" : "上行", down: "下行", harmonic: "同时听" }[mode] : ""}`;
  return `<div class="page-heading"><h1 class="page-title">练习</h1>${levelSwitch()}</div>
 ${active ? `<button class="practice-resume" data-act="resume"><span class="resume-play">${icon("play")}</span><span><b>继续上次练习</b><small>${active.label} · ${answered}/${active.questions.length}题</small></span>${icon("chevron", "row-chevron")}</button>` : ""}
 <div class="chips module-chips" role="group" aria-label="练习模块">${GROUPS.map((g) => `<button class="chip ${group === g.id ? "active" : ""}" aria-pressed="${group === g.id}" data-act="practice-group" data-group="${g.id}">${g.title}</button>`).join("")}</div>
 <div class="practice-skills" role="group" aria-label="选择练习专项">${g.skills.map((id) => `<button class="practice-skill ${id === skill ? "selected" : ""}" data-act="select-practice" data-skill="${id}" aria-pressed="${id === skill}"><span>${skillInfo(id).title}</span><span class="practice-radio" aria-hidden="true"></span></button>`).join("")}</div>
 <details class="practice-options" ${practiceOptionsOpen ? "open" : ""}><summary><span>${summary}</span><span class="adjust-label">调整${icon("chevron")}</span></summary>${configurationFields()}</details>
 <button class="primary practice-start" data-act="start">开始练习</button>
 <div class="practice-extras"><button data-act="start-mixed">${icon("practice")}<span>综合练习</span><small>${GROUPS.length * 3}题</small></button><button data-act="practice-wrong">${icon("wrong")}<span>错题巩固</span><small>${db.wrong.filter((q) => levelOf(q.skill) === db.level).length}题</small></button></div>`;
}

function mine() {
  const a = statsFor();
  return `<h1 class="page-title mine-title">我的<span class="inline-brand">简乐</span></h1><section class="stats"><div><strong>${db.totalSinceUpdate || 0}</strong><span class="tiny">升级后题次</span></div><div><strong>${a.n ? a.accuracy + "%" : "—"}</strong><span class="tiny">近20题正确率</span></div><div><strong>${db.wrong.length}</strong><span class="tiny">待复习</span></div></section>${report(db, levelTitle())}<div class="menu-group">${menuRow("wrong", "我的错题", "wrong", db.wrong.length)}${menuRow("history", "学习记录", "history")}</div><div class="menu-group">${menuRow("settings", "声音设置", "volume")}${menuRow("help", "使用说明", "help")}${menuRow("about", "关于简乐", "info")}</div>`;
}
function menuRow(to, title, ic, badge = 0) {
  return `<button class="menu-row" data-act="go" data-view="${to}"><span class="row-icon">${icon(ic)}</span><span class="row-copy">${title}</span>${badge ? `<span class="count-badge">${badge}</span>` : ""}${icon("chevron", "row-chevron")}</button>`;
}
function settings() {
  return `${backHead("声音设置", "go", "mine")}<div class="settings"><div class="setting-line"><label for="volume">音量 <span class="tiny" id="volume-value">${Math.round(db.settings.volume * 100)}%</span></label><input id="volume" type="range" min=".1" max="1" step=".05" value="${db.settings.volume}" data-setting="volume"></div><div class="setting-line"><label for="duration">单音时长</label><select id="duration" data-setting="duration">${[
    [0.65, "短"],
    [0.9, "适中"],
    [1.3, "长"],
  ]
    .map(
      ([v, t]) =>
        `<option value="${v}" ${db.settings.duration === v ? "selected" : ""}>${t}</option>`,
    )
    .join(
      "",
    )}</select></div><button class="secondary" data-act="demo" data-notes="60,64,67">${icon("play")} 试听钢琴</button><span class="tiny audio-state" data-audio-status aria-live="polite"></span></div>`;
}
function history() {
  const sessions = db.sessions.filter(
    (s) => recordFilter === "all" || (s.level || "primary") === recordFilter,
  );
  return `${backHead("学习记录", "go", "mine")}${recordChips()}${
    sessions.length
      ? `<div class="history-list">${sessions
          .slice(-30)
          .reverse()
          .map(
            (s) =>
              `<div class="history-row"><div><b>${s.label}</b><div class="tiny">${new Date(s.date).toLocaleDateString("zh-CN")} · ${s.answered !== undefined && s.answered < s.count ? s.answered + "/" + s.count + "题已答" : s.count + "题"} · ${LEVELS.find((l) => l.id === (s.level || "primary"))?.title || "初级"}</div></div><strong>${s.correct}/${s.answered ?? s.count}</strong></div>`,
          )
          .join("")}</div>`
      : '<div class="empty"><div class="empty-icon">' +
        icon("history") +
        "</div><h2>还没有完成的练习</h2></div>"
  }`;
}
function help() {
  return `${backHead("使用说明", "go", "mine")}<div class="help-content"><section><h3>怎么开始</h3><p>在“学习”里选知识点，先看例子，再开始练习。“练习”可以直接选择专项，或进行当前级别的综合练习。初级、中级与高级可在页面顶部切换，不需要解锁。</p></section><section><h3>答题与错题</h3><p>选择答案后点击“检查答案”。答完可查看解析和对应讲解；点击顶部题号可跳题或结束练习。错题自动收集，重新答对后移出；也可以练同类新题。</p></section><section><h3>钢琴播放</h3><p>采样会提前准备，加载时播放按钮暂不可用。上行、下行是先后发声，和声是同时发声。音量和单音时长可在“声音设置”调整。节奏与和弦连接使用两拍预备，可单独调整播放速度；和弦可同时弹响或逐音对照。</p></section><section><h3>记录保存在哪里</h3><p>进度和错题保存在当前浏览器，可保存退出、刷新后继续。尚不支持跨设备同步，清除浏览器数据可能丢失记录。最近正确率按最近20次作答统计；练习用时不包含暂停、后台停留和查看讲解的时间。</p></section><section><h3>学习范围</h3><p>初级包含五个模块、17个专项；中级包含七个模块、18个专项，覆盖三和弦、小调、调内音级与和弦、三连音、节奏和术语。高级新增九个模块、23个专项，覆盖和弦连接、七和弦及解决、半音阶、近关系调、移调、简谱音高互译、节奏与术语。题目为按乐理规则生成的练习，不作为正式考级试卷。当前以辨认、听辨和选择题为主，构成和弦与小节线练习采用谱面选择，暂不支持自由手写谱面。</p></section></div>`;
}
function about() {
  return `${backHead("关于简乐", "go", "mine")}<div class="about-mark">♪</div><h1 class="about-title">简乐</h1><p class="about-subtitle">乐理学习与练习</p><div class="help-content"><section><h3>钢琴音源</h3><p>Salamander Grand Piano · Alexander Holm，<a href="https://creativecommons.org/licenses/by/3.0/" target="_blank" rel="noopener">CC BY 3.0</a>。录音由 <a href="https://github.com/Tonejs/audio/tree/master/salamander" target="_blank" rel="noopener">Tone.js 音频仓库</a>分发。本应用按音高播放采样，并调整时值与音量。</p></section><section><h3>谱面字体</h3><p>Bravura · Steinberg Media Technologies，<a href="assets/fonts/LICENSE.txt" target="_blank">SIL Open Font License 1.1</a>。</p></section><section><h3>界面图标</h3><p>Material Symbols Rounded · Google，<a href="assets/icons/LICENSE.txt" target="_blank">Apache License 2.0</a>。调号与力度符号使用 Bravura。</p></section><section><h3>原卷练习</h3><p><a href="original/">打开旧版35题练习</a></p></section></div>`;
}
function wrong() {
  const filtered = scopedWrong();
  return `${backHead("我的错题", "go", wrongReturn)}${recordChips()}${filtered.length ? `<div class="section-head"><span class="tiny">${filtered.length}题</span></div><div class="bottom-actions"><button class="primary" data-act="start-wrong">重练错题</button><button class="secondary" data-act="reinforce-wrong">同类新题</button></div><div class="wrong-list">${filtered.map((q, i) => `<button class="menu-row" data-act="wrong-one" data-index="${db.wrong.indexOf(q)}"><span class="row-icon">${icon(levelOf(q.skill) !== "primary" ? groupFor(q.skill).icon : groupFor(q.skill).id)}</span><div class="row-copy"><b>${skillInfo(q.skill).title}</b><span class="tiny">${q.title}</span></div>${icon("chevron", "row-chevron")}</button>`).join("")}</div>` : `<div class="empty"><div class="empty-icon">${icon("check")}</div><h2>没有待复习的错题</h2><button class="secondary" data-act="go" data-view="practice">去练习</button></div>`}`;
}
function render() {
  clearNoteHighlight();
  let content =
    view === "home"
      ? home()
      : view === "module"
        ? modulePage()
        : view === "lesson"
          ? lesson()
          : view === "practice"
            ? practice()
            : view === "configure"
              ? configure()
              : view === "mine"
                ? mine()
                : view === "wrong"
                  ? wrong()
                  : view === "settings"
                    ? settings()
                    : view === "history"
                      ? history()
                      : view === "help"
                        ? help()
                        : view === "about"
                          ? about()
                          : view === "quiz"
                            ? questionPage()
                            : resultPage();
  const narrow = [
    "module",
    "lesson",
    "configure",
    "quiz",
    "result",
    "wrong",
    "settings",
    "history",
    "help",
    "about",
  ].includes(view);
  app.innerHTML = `<main class="shell view-${view} ${narrow ? "narrow" : ""}">${content}</main>${["home", "practice", "mine"].includes(view) ? nav() : ""}`;
  prepareScreenAudio();
}
function makeRun(
  questions,
  label,
  kind = "practice",
  runDifficulty = difficulty,
) {
  piano.stop();
  quiz = {
    level: db.level,
    difficulty: runDifficulty,
    questions,
    answers: {},
    index: 0,
    label,
    kind,
    elapsed: 0,
    started: Date.now(),
    finished: false,
  };
  view = "quiz";
  showMap = false;
  saveActive();
  render();
  window.scrollTo(0, 0);
}
function replaceActive(fn) {
  if (db.active) {
    ask("开始新的练习？", "上次未完成的进度将被替换，已答记录会保留。", fn);
  } else fn();
}
function start() {
  replaceActive(() => {
    const seed = Math.floor(Math.random() * 1e9);
    makeRun(
      Array.from({ length: count }, (_, i) =>
        makeQuestion(
          skill,
          i,
          seed,
          difficulty,
          ["b-chord-ear", "a-seventh-ear"].includes(skill)
            ? ["harmonic", "up"].includes(mode)
              ? mode
              : "harmonic"
            : mode,
        ),
      ),
      skillInfo(skill).title,
    );
  });
}
function saveActive() {
  if (!quiz || quiz.finished) return;
  db.active = structuredClone(quiz);
  save();
}
function resume() {
  quiz = structuredClone(db.active);
  quiz.level = quiz.level || db.level;
  quiz.started = Date.now();
  view = "quiz";
  showMap = false;
  render();
}
function fingerprint(q) {
  return [
    q.skill,
    q.type,
    q.title,
    q.feature || "",
    q.glyph || "",
    q.dot || false,
    q.meter?.join("/") || "",
    q.key ?? "",
    q.notes.map((n) => `${n.d}:${n.acc}`).join(","),
    q.correct,
    q.mode,
    JSON.stringify(q.rhythm || []),
    q.boundary || "",
    q.missingFrom ?? "",
    JSON.stringify(q.optionRhythms || {}),
  ].join("|");
}
function check() {
  const a = quiz.answers[quiz.index],
    q = quiz.questions[quiz.index];
  if (!a || a.checked) return;
  a.checked = true;
  a.correct = a.choice === q.correct;
  db.totalSinceUpdate = (db.totalSinceUpdate || 0) + 1;
  db.attempts.push({ skill: q.skill, correct: a.correct, date: Date.now() });
  db.attempts = db.attempts.slice(-1000);
  if (a.correct && quiz.kind !== "boost")
    db.wrong = db.wrong.filter((x) => fingerprint(x) !== fingerprint(q));
  else if (
    !a.correct &&
    !db.wrong.some((x) => fingerprint(x) === fingerprint(q))
  )
    db.wrong.push(structuredClone(q));
  db.wrong = db.wrong.slice(-200);
  saveActive();
  render();
  if (app.querySelector(".compare-panel")) window.scrollTo(0, 0);
  else app.querySelector(".feedback")?.scrollIntoView({ block: "start" });
}
function questionPage() {
  const q = quiz.questions[quiz.index],
    a = quiz.answers[quiz.index],
    checked = a?.checked;
  const compare = checked && !a.correct ? comparePanel(q, a.choice, icon) : "";
  return `<header class="back-head quiz-header"><button class="icon-button back" data-act="pause" aria-label="保存并返回">${icon("back")}</button><h2>${quiz.label}</h2><button class="question-count" data-act="map" aria-label="题目导航 ${quiz.index + 1}/${quiz.questions.length}">${quiz.index + 1}/${quiz.questions.length}</button></header><div class="progress"><i style="width:${((quiz.index + 1) / quiz.questions.length) * 100}%"></i></div>${showMap ? `<section class="question-navigation"><div class="map">${quiz.questions.map((_, i) => `<button data-act="jump" data-index="${i}" class="${i === quiz.index ? "current " : ""}${quiz.answers[i]?.checked ? (quiz.answers[i].correct ? "ok" : "bad") : ""}">${i + 1}</button>`).join("")}</div><button class="textbtn" data-act="end">结束练习</button></section>` : ""}<article class="q-card">${compare || `<h1>${q.title}</h1><p class="question-hint">单选</p>${q.sequence ? audioControls() : ""}${q.type === "ear" ? `<div class="listen"><button class="play" data-act="play-q" data-audio-play aria-label="播放题目音频">${icon("play")}</button><div class="waveform" aria-hidden="true">${[9, 15, 25, 18, 34, 47, 29, 18, 34, 58, 43, 25, 17, 30, 45, 62, 38, 24, 14, 28, 42, 32, 18, 23, 13, 8].map((h, i) => `<i style="--height:${h}px;--delay:${i * -0.06}s"></i>`).join("")}</div><p class="audio-state" data-audio-status aria-live="polite"></p></div>` : q.optionScores && q.hideNotes && !q.numbered ? "" : notation(q, { id: "question-staff" })}<div class="option-grid">${q.options.map((t, i) => `<button class="option ${q.optionScores || q.optionRhythms || q.optionNumbers ? "score-option " : ""}${a?.choice === t ? "selected " : ""}${checked && t === q.correct ? "correct " : ""}${checked && a.choice === t && !a.correct ? "wrong" : ""}" data-act="choose" data-choice="${i}" aria-pressed="${a?.choice === t}" ${checked ? "disabled" : ""}>${optionMarkup(q, t)}${q.optionScores || q.optionRhythms || q.optionNumbers ? `<span class="option-indicator" aria-hidden="true">${checked && t === q.correct ? icon("check") : ""}</span>` : checked && t === q.correct ? icon("check") : ""}</button>`).join("")}</div>${checked ? `<section class="feedback ${a.correct ? "good" : "bad"}"><strong>${a.correct ? "答对了" : "正确答案：" + q.correct}</strong>${!a.correct && briefFeedback(q, a.choice) ? `<p class="feedback-reason">${briefFeedback(q, a.choice)}</p>` : ""}${answerAudio(q)}<details class="answer-explanation"><summary>查看解析</summary><div class="answer-detail">${explanation(q)}${q.type === "ear" ? (levelOf(q.skill) !== "primary" ? notation(q, { reveal: true, id: "answer-staff" }) : staff(q.notes, { label: true, harmonic: q.mode === "harmonic", id: "answer-staff" })) : ""}${q.showAfterOnly || q.hideNotes || q.boundary || q.missingFrom !== undefined ? notation(q, { reveal: true, id: "revealed-concept" }) : ""}${q.type === "invert" ? staff([q.notes[1], note(q.notes[0].d + 7, q.notes[0].acc)], { label: true, id: "inversion-result" }) : ""}<div class="explanation-actions"><button class="textbtn" data-act="related">对应讲解 ${icon("chevron")}</button></div></div></details></section>` : ""}`}</article><div class="quiz-action">${checked ? `<button class="primary" data-act="next">${quiz.index === quiz.questions.length - 1 ? "完成练习" : "下一题"}</button>` : `<button class="primary" data-act="check" ${!a ? "disabled" : ""}>检查答案</button>`}</div>`;
}
function pause() {
  piano.stop();
  pauseRunClock(quiz);
  saveActive();
  go("practice");
}
function finish() {
  const incomplete =
    quiz.questions.length -
    Object.values(quiz.answers).filter((x) => x.checked).length;
  const done = () => {
    piano.stop();
    pauseRunClock(quiz);
    quiz.finished = true;
    result = structuredClone(quiz);
    const correct = Object.values(quiz.answers).filter(
      (x) => x.checked && x.correct,
    ).length;
    db.sessions.push({
      level: quiz.level || db.level,
      label: quiz.label,
      date: Date.now(),
      correct,
      answered: Object.values(quiz.answers).filter((x) => x.checked).length,
      count: quiz.questions.length,
    });
    db.sessions = db.sessions.slice(-60);
    for (const q of quiz.questions) {
      if (
        quiz.answers[quiz.questions.indexOf(q)]?.checked &&
        !db.completedLessons.includes(q.skill)
      )
        db.completedLessons.push(q.skill);
    }
    updateFocus(db, quiz);
    openChapters[db.level] = null;
    db.active = null;
    save();
    go("result");
  };
  if (incomplete)
    ask(
      "现在结束练习？",
      `还有 ${incomplete} 题未检查。它们将显示为未完成，不会计入作答正确率。`,
      done,
    );
  else done();
}
function resultPage() {
  if (!result) return "";
  const misses = [...new Set(missedQuestions(result).map((q) => q.skill))];
  return `${backHead("练习小结")}${summaryCard(result)}${misses.length ? `<div class="section-head"><h2>建议回看的知识点</h2></div>${misses.map((id) => `<button class="list-row" data-act="lesson" data-skill="${id}"><b>${skillInfo(id).title}</b><span>看讲解 →</span></button>`).join("")}` : ""}<div class="section-head"><h2>逐题回顾</h2></div>${result.questions
    .map((q, i) => {
      const a = result.answers[i];
      return `<details class="card"><summary style="cursor:pointer;font-size:14px">第${i + 1}题 · ${skillInfo(q.skill).title} <span style="float:right">${!a?.checked ? "未完成" : a.correct ? "✓ 正确" : "待巩固"}</span></summary><div style="margin-top:15px">${notation(q, { reveal: true, id: "review-" + i })}<div class="tiny">你的选择：${a?.choice || "未选择"} · 正确答案：${q.correct}</div><p>${explanation(q)}</p>${q.sequence ? audioControls() : ""}${answerAudio(q, i)}</div></details>`;
    })
    .join("")}`;
}
function ask(title, body, fn) {
  let dialog = document.createElement("dialog");
  dialog.innerHTML = `<h3>${title}</h3><p>${body}</p><div class="bottom-actions"><button class="secondary" data-cancel>取消</button><button class="primary" data-confirm>确认</button></div>`;
  document.body.append(dialog);
  dialog.querySelector("[data-cancel]").onclick = () => {
    dialog.close();
    dialog.remove();
  };
  dialog.querySelector("[data-confirm]").onclick = () => {
    dialog.close();
    dialog.remove();
    fn();
  };
  dialog.addEventListener("cancel", () => dialog.remove());
  dialog.showModal();
}
let relatedReturn = false;
app.addEventListener(
  "toggle",
  (e) => {
    const chapter = e.target;
    if (chapter.matches?.(".practice-options") && app.contains(chapter)) {
      practiceOptionsOpen = chapter.open;
      return;
    }
    if (!chapter.matches?.("details[data-chapter]") || !app.contains(chapter))
      return;
    if (chapter.open) {
      openChapters[db.level] = chapter.dataset.chapter;
      app.querySelectorAll("details[data-chapter][open]").forEach((other) => {
        if (other !== chapter) other.open = false;
      });
    } else if (openChapters[db.level] === chapter.dataset.chapter)
      openChapters[db.level] = "";
  },
  true,
);
app.addEventListener("pointerdown", () => piano.unlock(), { capture: true });
app.addEventListener(
  "keydown",
  (e) => {
    if (e.key === "Enter" || e.key === " ") piano.unlock();
  },
  { capture: true },
);
app.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.disabled) return;
  const a = el.dataset.act;
  switch (a) {
    case "boost": {
      const row = db.focus?.[el.dataset.skill];
      if (row)
        replaceActive(() => {
          db.level = levelOf(row.id);
          GROUPS = groupsFor(db.level);
          group = groupFor(row.id).id;
          skill = row.id;
          makeRun(
            followUp(row),
            skillInfo(row.id).title + " · 补练",
            "boost",
            "varied",
          );
        });
      break;
    }
    case "level": {
      piano.stop();
      if (quiz && !quiz.finished && view === "quiz") {
        pauseRunClock(quiz);
        saveActive();
      }
      db.level = el.dataset.level;
      GROUPS = groupsFor(db.level);
      group = GROUPS[0].id;
      skill = GROUPS[0].skills[0];
      quiz = null;
      save();
      render();
      break;
    }
    case "record-filter":
      recordFilter = el.dataset.filter;
      render();
      break;
    case "module":
      group = el.dataset.group;
      go("module");
      break;
    case "practice-group":
      group = el.dataset.group;
      selectPracticeSkill(GROUPS.find((g) => g.id === group).skills[0]);
      render();
      break;
    case "select-practice":
      selectPracticeSkill(el.dataset.skill);
      render();
      break;
    case "practice-wrong":
      recordFilter = db.level;
      wrongReturn = "practice";
      go("wrong");
      break;
    case "result-wrong": {
      const questions = missedQuestions(result);
      if (questions.length)
        replaceActive(() =>
          makeRun(structuredClone(questions), "本次错题巩固", "wrong"),
        );
      break;
    }
    case "group-practice":
      group = el.dataset.group;
      go("practice");
      break;
    case "module-mixed": {
      const g = GROUPS.find((x) => x.id === el.dataset.group);
      replaceActive(() => {
        const seed = Math.floor(Math.random() * 1e9);
        makeRun(
          Array.from({ length: 10 }, (_, i) =>
            makeQuestion(g.skills[i % g.skills.length], i, seed, "basic", "up"),
          ),
          g.title + "综合练习",
          "mixed",
          "basic",
        );
      });
      break;
    }
    case "go":
      relatedReturn = false;
      if (el.dataset.view === "wrong")
        wrongReturn = view === "practice" ? "practice" : "mine";
      go(el.dataset.view);
      break;
    case "lesson":
      skill = el.dataset.skill;
      group = groupFor(skill).id;
      relatedReturn = false;
      go("lesson");
      break;
    case "configure":
      selectPracticeSkill(el.dataset.skill);
      group = groupFor(skill).id;
      go("configure");
      break;
    case "difficulty":
      difficulty = el.dataset.value;
      savePracticePreferences();
      render();
      break;
    case "mode":
      mode = el.dataset.value;
      savePracticePreferences();
      render();
      break;
    case "count":
      count = Number(el.dataset.value);
      savePracticePreferences();
      render();
      break;
    case "start":
      start();
      break;
    case "resume":
      resume();
      break;
    case "demo": {
      const played = el.dataset.sequence
        ? piano.playSequence(
            JSON.parse(decodeURIComponent(el.dataset.sequence)),
            db.settings.bpm || 80,
            2,
          )
        : piano.play(
            el.dataset.notes.split(",").map(Number),
            el.dataset.mode || "up",
          );
      if (played) {
        if (el.matches(".compare-row")) el.classList.add("sounding");
        highlightPlayback(el);
      }
      break;
    }
    case "play-q":
      playQuestion(quiz.questions[quiz.index], undefined, el);
      break;
    case "answer-audio":
      playQuestion(questionForButton(el), el.dataset.mode || undefined, el);
      break;
    case "chord-arpeggio":
      playQuestion(quiz.questions[quiz.index], "up", el);
      break;
    case "choose": {
      const i = quiz.index;
      if (quiz.answers[i]?.checked) break;
      quiz.answers[i] = {
        choice: quiz.questions[i].options[Number(el.dataset.choice)],
        checked: false,
      };
      saveActive();
      render();
      break;
    }
    case "check":
      piano.stop();
      check();
      break;
    case "previous":
      piano.stop();
      quiz.index--;
      saveActive();
      render();
      window.scrollTo(0, 0);
      break;
    case "next":
      if (quiz.index < quiz.questions.length - 1) {
        piano.stop();
        quiz.index++;
        saveActive();
        render();
        window.scrollTo(0, 0);
      } else finish();
      break;
    case "jump":
      piano.stop();
      quiz.index = Number(el.dataset.index);
      saveActive();
      render();
      break;
    case "map":
      showMap = !showMap;
      render();
      break;
    case "pause":
      pause();
      break;
    case "end":
      finish();
      break;
    case "related":
      pauseRunClock(quiz);
      saveActive();
      skill = quiz.questions[quiz.index].skill;
      relatedReturn = true;
      piano.stop();
      view = "lesson";
      render();
      app.querySelector(".back").dataset.act = "return-quiz";
      app.querySelector(".bottom-actions").innerHTML =
        '<button class="primary" data-act="return-quiz">返回当前练习 →</button>';
      break;
    case "return-quiz":
      relatedReturn = false;
      resumeRunClock(quiz);
      saveActive();
      view = "quiz";
      render();
      window.scrollTo(0, 0);
      break;
    case "start-mixed":
      replaceActive(() => {
        const seed = Math.floor(Math.random() * 1e9);
        makeRun(
          shuffle(
            GROUPS.flatMap((g) =>
              Array.from({ length: 3 }, (_, i) =>
                makeQuestion(
                  shuffle(g.skills)[i % g.skills.length],
                  i + GROUPS.indexOf(g) * 3,
                  seed,
                  "basic",
                  "up",
                ),
              ),
            ),
          ),
          levelTitle() + "综合练习",
          "mixed",
          "basic",
        );
      });
      break;
    case "reinforce-wrong": {
      if (!scopedWrong().length) {
        toast("当前没有待巩固错题");
        break;
      }
      replaceActive(() => {
        const seed = Math.floor(Math.random() * 1e9),
          src = scopedWrong().slice();
        makeRun(
          Array.from({ length: 5 }, (_, i) =>
            makeQuestion(
              src[i % src.length].skill,
              i,
              seed,
              "varied",
              src[i % src.length].mode,
            ),
          ),
          "同类补练",
          "practice",
        );
      });
      break;
    }
    case "start-wrong":
      if (!scopedWrong().length) {
        toast("当前没有待巩固错题");
        break;
      }
      replaceActive(() =>
        makeRun(
          structuredClone(scopedWrong().slice(0, 15)),
          "错题巩固",
          "wrong",
        ),
      );
      break;
    case "wrong-one":
      replaceActive(() =>
        makeRun(
          [structuredClone(db.wrong[Number(el.dataset.index)])],
          "错题巩固",
          "wrong",
        ),
      );
      break;
    case "again": {
      const old = result;
      replaceActive(() => {
        const seed = Math.floor(Math.random() * 1e9);
        makeRun(
          old.questions.map((q, i) =>
            makeQuestion(q.skill, i, seed, old.difficulty || "basic", q.mode),
          ),
          old.label,
          "practice",
          old.difficulty || "basic",
        );
      });
      break;
    }
    case "review-audio": {
      const q = result.questions[Number(el.dataset.index)];
      playQuestion(q, undefined, el);
      break;
    }
  }
});
app.addEventListener("input", (e) => {
  const key = e.target.dataset.setting;
  if (key) {
    db.settings[key] = Number(e.target.value);
    if (key !== "bpm") piano[key] = db.settings[key];
    else piano.stop();
    const v = document.querySelector("#volume-value");
    if (v) v.textContent = Math.round(db.settings.volume * 100) + "%";
    save();
  }
});
window.addEventListener("pagehide", () => {
  piano.stop();
  if (quiz && !quiz.finished && view === "quiz") {
    pauseRunClock(quiz);
    saveActive();
  }
});
document.addEventListener("visibilitychange", () => {
  if (document.hidden) piano.stop();
  if (quiz && !quiz.finished && view === "quiz") {
    if (document.hidden) pauseRunClock(quiz);
    else resumeRunClock(quiz);
    saveActive();
  }
});
window.addEventListener("pageshow", () => {
  if (quiz && !quiz.finished && view === "quiz" && !document.hidden) {
    resumeRunClock(quiz);
    saveActive();
  }
});
if (location.hash === "#listen") {
  db.level = "intermediate";
  GROUPS = groupsFor(db.level);
  skill = "b-chord-ear";
  group = groupFor(skill).id;
  mode = preferences.chordMode;
  view = db.active ? "home" : "configure";
  window.history.replaceState(null, "", location.pathname + location.search);
}

render();
piano.preload();
