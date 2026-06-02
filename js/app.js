/* ═══════════════════════════════════════════
   PROBLEM BANK — app.js
   ═══════════════════════════════════════════

   FILE NAMING CONVENTION:
   ───────────────────────
   Place files inside:
     problems/<Topic>/questions/   → XXX_P.txt  or  XXX_P.png / .jpg
     problems/<Topic>/answers/     → XXX_A.txt
     problems/<Topic>/solutions/   → XXX_S.png / .jpg  or  XXX_S.txt

   Examples:
     problems/Theta/questions/001_P.txt
     problems/Theta/questions/001_P.png
     problems/Theta/answers/001_A.txt
     problems/Theta/solutions/001_S.png

   The app auto-detects text vs image for problems and solutions.
   Answers are ALWAYS .txt and compared case-insensitively, trimmed.

   POINT SYSTEM:
   ─────────────
   First-attempt correct  → +10 pts, streak continues
   Second-attempt correct → +5  pts, streak resets
   Incorrect (both wrong) → +0  pts, streak resets
   Streak bonus: every 3 correct in a row → +3 bonus pts
═══════════════════════════════════════════ */

'use strict';

// ── CONFIG ─────────────────────────────────
const TOPICS = [
  { id: 'Theta', glyph: 'Θ', desc: 'General Mathematics'      },
  { id: 'Alpha', glyph: 'Α', desc: 'Algebra & Number Theory'   },
  { id: 'Mu',    glyph: 'Μ', desc: 'Calculus & Analysis'       },
  { id: 'Stats', glyph: 'Σ', desc: 'Probability & Statistics'  },
  { id: 'AMC',   glyph: '⬡', desc: 'AMC 8 / 10 / 12'          },
  { id: 'AIME',  glyph: '✦', desc: 'Invitational Exam'         },
];

const IMG_EXTS      = ['png', 'jpg', 'jpeg', 'gif', 'webp', 'svg'];
const POINTS_FIRST  = 10;
const POINTS_SECOND = 5;
const STREAK_BONUS  = 3;
const STREAK_EVERY  = 3;

// ── STATE ───────────────────────────────────
let state = {
  score:        0,
  streak:       0,
  maxStreak:    0,
  history:      [],          // { topic, probNum, result:'first'|'second'|'miss', points, time }
  doneSolver:   new Set(),   // "Topic/001" strings already completed in solver

  // current solver context
  currentTopic:    null,
  currentProbNum:  null,
  currentAnswer:   null,     // trimmed correct answer string
  attemptsLeft:    2,
};

// ── DOM REFS ────────────────────────────────
const $ = id => document.getElementById(id);

const DOM = {
  navTabs:           document.querySelectorAll('.nav-tab'),
  tabPractice:       $('tab-practice'),
  tabHistory:        $('tab-history'),

  viewTopics:        $('view-topics'),
  viewList:          $('view-problem-list'),
  viewSolver:        $('view-solver'),

  listTopicName:     $('listTopicName'),
  listHeading:       $('listHeading'),
  listSubheading:    $('listSubheading'),
  problemList:       $('problemList'),

  backToTopics:      $('backToTopics'),
  backToList:        $('backToList'),
  backToListSolver:  $('backToListFromSolver'),

  solverTopic:       $('solverTopic'),
  solverProbNum:     $('solverProbNum'),
  problemPanel:      $('problemPanel'),

  dot1:              $('dot1'),
  dot2:              $('dot2'),
  attemptsLabel:     $('attemptsLabel'),

  answerInput:       $('answerInput'),
  submitBtn:         $('submitBtn'),
  feedbackBox:       $('feedbackBox'),

  solutionPanel:     $('solutionPanel'),
  solutionContent:   $('solutionContent'),

  nextRow:           $('nextRow'),
  nextProblemBtn:    $('nextProblemBtn'),

  scoreDisplay:      $('scoreDisplay'),
  ringFill:          $('ringFill'),
  streakDisplay:     $('streakDisplay'),

  hstatTotal:        $('hstat-total'),
  hstatCorrect:      $('hstat-correct'),
  hstatFirst:        $('hstat-first'),
  hstatScore:        $('hstat-score'),
  historyEmpty:      $('historyEmpty'),
  historyTableWrap:  $('historyTableWrap'),
  historyBody:       $('historyBody'),
  historyClearRow:   $('historyClearRow'),
  clearHistoryBtn:   $('clearHistoryBtn'),
};

// ── UTILITY ─────────────────────────────────

/**
 * Try fetching a file at a given path. Returns { ok, text, url, isImage }.
 * For images, 'text' will be null and 'url' will be the src path.
 */
async function tryFetch(path) {
  try {
    const res = await fetch(path);
    if (!res.ok) return null;
    const ext = path.split('.').pop().toLowerCase();
    if (IMG_EXTS.includes(ext)) return { isImage: true, url: path };
    const text = await res.text();
    return { isImage: false, text: text.trim() };
  } catch {
    return null;
  }
}

/**
 * Discover all problem numbers for a topic.
 * We enumerate answer files (always .txt) and derive the problem list.
 * Since we can't list directory contents from the browser, we probe
 * numbers 001–999 until we hit 5 consecutive misses.
 */
async function discoverProblems(topic) {
  const numbers = [];
  let misses = 0;
  for (let i = 1; i <= 999; i++) {
    const num = String(i).padStart(3, '0');
    const path = `problems/${topic}/answers/${num}_A.txt`;
    const result = await tryFetch(path);
    if (result && !result.isImage) {
      numbers.push(num);
      misses = 0;
    } else {
      misses++;
      if (misses >= 5) break;
    }
  }
  return numbers;
}

/**
 * For a given topic + number, find the problem file (txt or image).
 */
async function fetchProblem(topic, num) {
  const base = `problems/${topic}/questions/${num}_P`;
  // Try text first
  const txt = await tryFetch(`${base}.txt`);
  if (txt && !txt.isImage) return { type: 'text', content: txt.text };
  // Try image extensions
  for (const ext of IMG_EXTS) {
    const img = await tryFetch(`${base}.${ext}`);
    if (img) return { type: 'image', url: img.url };
  }
  return null;
}

/**
 * For a given topic + number, find the solution file (image or txt).
 */
async function fetchSolution(topic, num) {
  const base = `problems/${topic}/solutions/${num}_S`;
  // Try image first (solutions are usually screenshots)
  for (const ext of IMG_EXTS) {
    const img = await tryFetch(`${base}.${ext}`);
    if (img) return { type: 'image', url: img.url };
  }
  // Fallback to text
  const txt = await tryFetch(`${base}.txt`);
  if (txt && !txt.isImage) return { type: 'text', content: txt.text };
  return null;
}

function normalise(str) {
  return (str || '').trim().toLowerCase().replace(/\s+/g, ' ');
}

// ── TAB SWITCHING ───────────────────────────
DOM.navTabs.forEach(btn => {
  btn.addEventListener('click', () => {
    const tab = btn.dataset.tab;
    DOM.navTabs.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    document.querySelectorAll('.tab-section').forEach(s => s.classList.remove('active'));
    $(`tab-${tab}`).classList.add('active');
    if (tab === 'history') renderHistory();
  });
});

// ── VIEW ROUTING ────────────────────────────
function showView(name) {
  document.querySelectorAll('#tab-practice .view').forEach(v => v.classList.remove('active'));
  $(`view-${name}`).classList.add('active');
}

// ── TOPIC DISCOVERY ─────────────────────────

let topicProblemCache = {}; // topic -> [nums]

async function loadTopicCounts() {
  for (const t of TOPICS) {
    const nums = await discoverProblems(t.id);
    topicProblemCache[t.id] = nums;
    const el = $(`tc-${t.id}`);
    if (el) {
      el.textContent = nums.length === 1 ? '1 problem' : `${nums.length} problems`;
    }
  }
}

// ── TOPIC CARDS ─────────────────────────────
document.querySelectorAll('.topic-card').forEach(card => {
  card.addEventListener('click', () => {
    const topic = card.dataset.topic;
    openTopicList(topic);
  });
});

async function openTopicList(topic) {
  DOM.listTopicName.textContent = topic;
  DOM.listHeading.textContent   = topic;

  const t = TOPICS.find(t => t.id === topic);
  DOM.listSubheading.textContent = t ? t.desc.toUpperCase() : '';

  // Fetch if not cached
  if (!topicProblemCache[topic]) {
    DOM.problemList.innerHTML = `<div style="font-family:var(--font-mono);color:var(--text-muted);padding:2rem;font-size:0.8rem;">Loading problems…</div>`;
    topicProblemCache[topic] = await discoverProblems(topic);
  }

  renderProblemList(topic, topicProblemCache[topic]);
  showView('problem-list');
}

function renderProblemList(topic, nums) {
  DOM.problemList.innerHTML = '';
  if (!nums.length) {
    DOM.problemList.innerHTML = `<div style="font-family:var(--font-mono);color:var(--text-muted);padding:2rem;font-size:0.8rem;">No problems found for <strong>${topic}</strong>.<br>Add files to <code>problems/${topic}/</code> to get started.</div>`;
    return;
  }
  nums.forEach(num => {
    const key = `${topic}/${num}`;
    const done = state.doneSolver.has(key);
    const div = document.createElement('button');
    div.className = `problem-item${done ? ' done' : ''}`;
    div.innerHTML = `
      <span class="prob-number">${num}</span>
      <span class="prob-label">Problem ${parseInt(num, 10)}</span>
      <span class="prob-badge">→</span>
    `;
    div.addEventListener('click', () => openSolver(topic, num));
    DOM.problemList.appendChild(div);
  });
}

// ── NAVIGATION ──────────────────────────────
DOM.backToTopics.addEventListener('click', () => showView('topics'));
DOM.backToList.addEventListener('click', () => {
  const topic = DOM.listTopicName.textContent;
  renderProblemList(topic, topicProblemCache[topic] || []);
  showView('problem-list');
});
DOM.backToListSolver.addEventListener('click', () => {
  const topic = DOM.listTopicName.textContent;
  renderProblemList(topic, topicProblemCache[topic] || []);
  showView('problem-list');
});

// ── SOLVER ──────────────────────────────────

let _solverNums = [];   // list of problem numbers in current topic
let _solverIdx  = 0;    // index into _solverNums

async function openSolver(topic, num) {
  // Set context
  state.currentTopic   = topic;
  state.currentProbNum = num;
  state.attemptsLeft   = 2;
  state.currentAnswer  = null;

  DOM.solverTopic.textContent   = topic;
  DOM.solverProbNum.textContent = `Problem ${parseInt(num, 10)}`;

  // Store for next-problem navigation
  _solverNums = topicProblemCache[topic] || [];
  _solverIdx  = _solverNums.indexOf(num);

  // Reset UI
  resetSolverUI();
  showView('solver');

  // Load problem
  DOM.problemPanel.innerHTML = `<div class="prob-text" style="color:var(--text-muted);font-size:0.85rem;font-family:var(--font-mono);">Loading…</div>`;

  const [probData, ansData] = await Promise.all([
    fetchProblem(topic, num),
    tryFetch(`problems/${topic}/answers/${num}_A.txt`)
  ]);

  // Render problem
  if (probData) {
    if (probData.type === 'image') {
      DOM.problemPanel.innerHTML = `<img src="${probData.url}" alt="Problem ${num}" />`;
    } else {
      DOM.problemPanel.innerHTML = `<div class="prob-text">${escapeHtml(probData.content)}</div>`;
    }
  } else {
    DOM.problemPanel.innerHTML = `<div class="prob-text" style="color:var(--text-muted);font-family:var(--font-mono);font-size:0.85rem;">Problem file not found.<br>Expected: <code>problems/${topic}/questions/${num}_P.txt</code> or an image variant.</div>`;
  }

  // Store answer
  if (ansData && !ansData.isImage) {
    state.currentAnswer = ansData.text;
  } else {
    showFeedback('info', 'Answer file not found — cannot grade this problem.');
    DOM.submitBtn.disabled  = true;
    DOM.answerInput.disabled = true;
  }

  DOM.answerInput.focus();
}

function resetSolverUI() {
  DOM.answerInput.value   = '';
  DOM.answerInput.disabled = false;
  DOM.submitBtn.disabled  = false;
  DOM.feedbackBox.className = 'feedback-box';
  DOM.feedbackBox.textContent = '';
  DOM.solutionPanel.classList.add('hidden');
  DOM.nextRow.classList.add('hidden');

  DOM.dot1.className = 'attempt-dot active';
  DOM.dot2.className = 'attempt-dot';
  DOM.attemptsLabel.textContent = '2 attempts remaining';
}

// ── SUBMIT LOGIC ─────────────────────────────

DOM.submitBtn.addEventListener('click', handleSubmit);
DOM.answerInput.addEventListener('keydown', e => {
  if (e.key === 'Enter') handleSubmit();
});

async function handleSubmit() {
  if (DOM.submitBtn.disabled) return;
  const userAnswer = DOM.answerInput.value;
  if (!userAnswer.trim()) return;

  const correct = normalise(userAnswer) === normalise(state.currentAnswer);
  const attemptsUsed = 3 - state.attemptsLeft; // 0 = first attempt, 1 = second

  if (correct) {
    const isFirstTry = state.attemptsLeft === 2;
    const points = isFirstTry ? POINTS_FIRST : POINTS_SECOND;

    // Update streak
    if (isFirstTry) {
      state.streak++;
      state.maxStreak = Math.max(state.streak, state.maxStreak);
    } else {
      state.streak = 0;
    }

    let bonusMsg = '';
    if (isFirstTry && state.streak > 0 && state.streak % STREAK_EVERY === 0) {
      state.score += points + STREAK_BONUS;
      bonusMsg = ` +${STREAK_BONUS} streak bonus!`;
    } else {
      state.score += points;
    }

    updateScoreUI();

    DOM.dot1.className = 'attempt-dot correct';
    if (!isFirstTry) DOM.dot2.className = 'attempt-dot correct';

    const label = isFirstTry
      ? `✓ Correct! +${points} pts${bonusMsg}`
      : `✓ Correct on second attempt. +${points} pts`;

    showFeedback('correct', label);
    lockInput();

    recordHistory(isFirstTry ? 'first' : 'second', points);
    await revealSolution();

  } else {
    state.attemptsLeft--;

    if (state.attemptsLeft === 1) {
      // First miss, one try left
      DOM.dot1.className = 'attempt-dot used';
      DOM.dot2.className = 'attempt-dot active';
      DOM.attemptsLabel.textContent = '1 attempt remaining';
      showFeedback('incorrect', '✗ Incorrect. One attempt remaining.');
      DOM.answerInput.value = '';
      DOM.answerInput.focus();

    } else {
      // Second miss
      DOM.dot2.className = 'attempt-dot used';
      DOM.attemptsLabel.textContent = '0 attempts remaining';

      state.streak = 0;
      updateScoreUI();

      showFeedback('incorrect', `✗ Incorrect. The answer was: ${state.currentAnswer}`);
      lockInput();

      recordHistory('miss', 0);
      await revealSolution();
    }
  }
}

function lockInput() {
  DOM.answerInput.disabled = true;
  DOM.submitBtn.disabled   = true;
}

async function revealSolution() {
  const { currentTopic: topic, currentProbNum: num } = state;

  // Mark done
  state.doneSolver.add(`${topic}/${num}`);

  // Load solution
  const solData = await fetchSolution(topic, num);
  if (solData) {
    if (solData.type === 'image') {
      DOM.solutionContent.innerHTML = `<img src="${solData.url}" alt="Solution ${num}" />`;
    } else {
      DOM.solutionContent.innerHTML = `<div class="sol-text">${escapeHtml(solData.content)}</div>`;
    }
  } else {
    DOM.solutionContent.innerHTML = `<div class="sol-text" style="color:var(--text-muted);font-family:var(--font-mono);font-size:0.8rem;">Solution file not found.<br>Expected: <code>problems/${topic}/solutions/${num}_S.png</code> or similar.</div>`;
  }

  DOM.solutionPanel.classList.remove('hidden');
  DOM.nextRow.classList.remove('hidden');
}

// Next problem button
DOM.nextProblemBtn.addEventListener('click', () => {
  if (_solverNums.length === 0) return;
  const nextIdx = _solverIdx + 1;
  if (nextIdx < _solverNums.length) {
    _solverIdx = nextIdx;
    openSolver(state.currentTopic, _solverNums[nextIdx]);
  } else {
    // End of list
    showFeedback('info', 'You\'ve reached the last problem in this topic!');
    DOM.nextProblemBtn.textContent = 'All done!';
    DOM.nextProblemBtn.disabled = true;
  }
});

// ── FEEDBACK ─────────────────────────────────
function showFeedback(type, msg) {
  DOM.feedbackBox.className  = `feedback-box show ${type}`;
  DOM.feedbackBox.textContent = msg;
}

// ── SCORE UI ─────────────────────────────────
function updateScoreUI() {
  DOM.scoreDisplay.textContent = state.score;
  DOM.scoreDisplay.classList.remove('pulse');
  void DOM.scoreDisplay.offsetWidth; // reflow trick
  DOM.scoreDisplay.classList.add('pulse');

  // Ring: based on score, fills every 100 pts
  const pct   = Math.min((state.score % 100) / 100, 1);
  const circ  = 2 * Math.PI * 18; // r=18
  const offset = circ * (1 - pct);
  DOM.ringFill.style.strokeDashoffset = offset;

  // Streak display
  DOM.streakDisplay.textContent = state.streak > 0
    ? `${state.streak} streak 🔥`
    : '— streak';
}

// ── HISTORY ──────────────────────────────────
function recordHistory(result, points) {
  state.history.push({
    topic:   state.currentTopic,
    probNum: state.currentProbNum,
    result,
    points,
    time:    new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
  });
}

function renderHistory() {
  const h = state.history;

  DOM.hstatTotal.textContent   = h.length;
  DOM.hstatCorrect.textContent = h.filter(x => x.result !== 'miss').length;
  DOM.hstatFirst.textContent   = h.filter(x => x.result === 'first').length;
  DOM.hstatScore.textContent   = state.score;

  if (!h.length) {
    DOM.historyEmpty.style.display     = '';
    DOM.historyTableWrap.style.display = 'none';
    DOM.historyClearRow.style.display  = 'none';
    return;
  }

  DOM.historyEmpty.style.display     = 'none';
  DOM.historyTableWrap.style.display = '';
  DOM.historyClearRow.style.display  = '';

  DOM.historyBody.innerHTML = '';
  h.forEach((entry, i) => {
    const tr = document.createElement('tr');
    const resultLabel = entry.result === 'first'  ? 'First try'
                      : entry.result === 'second' ? '2nd try'
                      : 'Incorrect';
    const badgeClass  = entry.result === 'first'  ? 'first-try'
                      : entry.result === 'second' ? 'second-try'
                      : 'incorrect';
    tr.innerHTML = `
      <td>${i + 1}</td>
      <td>${escapeHtml(entry.topic)}</td>
      <td>Problem ${parseInt(entry.probNum, 10)}</td>
      <td><span class="result-badge ${badgeClass}">${resultLabel}</span></td>
      <td style="color:var(--gold);font-weight:700">${entry.points > 0 ? '+' + entry.points : '—'}</td>
      <td>${entry.time}</td>
    `;
    DOM.historyBody.appendChild(tr);
  });
}

DOM.clearHistoryBtn.addEventListener('click', () => {
  if (!confirm('Clear all history? Your score will also reset.')) return;
  state.history  = [];
  state.score    = 0;
  state.streak   = 0;
  state.doneSolver.clear();
  updateScoreUI();
  renderHistory();
  // Refresh problem list badges
  const topic = DOM.listTopicName.textContent;
  if (topicProblemCache[topic]) renderProblemList(topic, topicProblemCache[topic]);
});

// ── HELPERS ──────────────────────────────────
function escapeHtml(str) {
  return (str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ── INIT ─────────────────────────────────────
(async () => {
  updateScoreUI();
  await loadTopicCounts();
})();
