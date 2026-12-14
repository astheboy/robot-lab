import './style.css';
import { Blockly, createWorkspace, makeToolbox } from './blocks.js';
import { World } from './world.js';
import { Runner } from './runner.js';
import { Scene3D } from './scene.js';
import { GestureCam } from './gesture.js';
import { unlockAudio } from './audio.js';
import { MISSIONS, LESSONS } from './missions.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const SENSOR_INFO = {
  IN1: { name: 'IN1 거리 센서', max: 100 },
  IN2: { name: 'IN2 소리 센서', max: 255 },
  IN3: { name: 'IN3 빛 센서', max: 350 },
};
const SHAPE_TEXT = { THUMB: '👍 엄지 위로', FIST: '✊ 쥔손', PALM: '✋ 편손', NONE: '손 없음' };

const state = {
  mission: null,
  world: null,
  runner: null,
  running: false,
  paused: false,
  stepMode: false,
  ws: null,
  scene: null,
  saved: {},
  completed: new Set(),
  hintLevel: 0,
  gesture: 'NONE',
  gestureMode: 'cam',
  cam: null,
};

// ---------------- 홈 ----------------
function renderHome() {
  const box = $('#lessons');
  box.innerHTML = '';
  for (const L of LESSONS) {
    const sec = document.createElement('section');
    sec.className = 'lesson';
    sec.innerHTML = `<h2>${L.title} <small>교과서 ${L.page}</small></h2><div class="mcards"></div>`;
    const grid = sec.querySelector('.mcards');
    for (const m of MISSIONS.filter((x) => x.lesson === L.n)) {
      const b = document.createElement('button');
      b.className = 'mcard' + (state.completed.has(m.id) ? ' done' : '');
      b.innerHTML = `<span class="id">${m.id} · ${m.robotName}</span><span class="t">${m.title}</span><span class="s">${m.goal}</span>`;
      b.onclick = () => openMission(m);
      grid.appendChild(b);
    }
    box.appendChild(sec);
  }
}

// ---------------- 미션 열기 ----------------
function openMission(m) {
  unlockAudio();
  saveProgram();
  state.mission = m;
  state.hintLevel = 0;
  $('#home').hidden = true;
  $('#lab').hidden = false;
  $('#m-badge').textContent = m.id;
  $('#m-title').textContent = m.title;
  $('#m-goal').textContent = '목표: ' + m.goal;

  if (!state.scene) state.scene = new Scene3D($('#view'));
  const isParts = m.mode === 'parts';
  $('#blockly').hidden = isParts;
  $('#parts').hidden = !isParts;
  $('#runBtn').hidden = isParts;
  $('#stepBtn').hidden = isParts;
  $('#events').hidden = !m.eventButtons;
  $('#gesturePanel').hidden = !m.gesture;

  if (!isParts) {
    const tb = makeToolbox(m.toolbox);
    if (!state.ws) {
      state.ws = createWorkspace($('#blockly'), tb);
      state.ws.addChangeListener(onWsChange);
    } else {
      state.ws.updateToolbox(tb);
    }
    loadProgram(m);
    requestAnimationFrame(() => Blockly.svgResize(state.ws));
  } else {
    renderParts(m);
  }

  buildSensors(m);
  resetWorld();
  showIntro(m);
  if (!m.gesture && state.cam) { state.cam.stop(); }
}

function saveProgram() {
  if (state.ws && state.mission && state.mission.mode !== 'parts') {
    state.saved[state.mission.id] = Blockly.serialization.workspaces.save(state.ws);
  }
}

function loadProgram(m) {
  const ws = state.ws;
  ws.clear();
  let data = state.saved[m.id];
  // 교과서처럼 M5는 M4에서 만든 따라오기 프로그램에 기능을 더해 간다
  if (!data && m.id === 'M5' && state.saved.M4) data = state.saved.M4;
  if (data) {
    Blockly.serialization.workspaces.load(data, ws);
  } else {
    Blockly.serialization.blocks.append({ type: 'robot_start', x: 30, y: 30 }, ws);
  }
  ws.scrollCenter();
}

function onWsChange(e) {
  if (e.isUiEvent) return;
  if (state.running || state.runner) {
    // 실행 중에 블록을 고치면 처음부터 다시
    if ([Blockly.Events.BLOCK_CHANGE, Blockly.Events.BLOCK_CREATE, Blockly.Events.BLOCK_DELETE, Blockly.Events.BLOCK_MOVE].includes(e.type)) {
      stopRun();
      resetWorld();
    }
  }
}

// ---------------- 세계 / 실행 ----------------
function resetWorld() {
  const m = state.mission;
  state.world = new World(m);
  state.world.onHandStart = () => onHandStarted();
  state.world.onPhase = (p, t) => phase(p, t);
  state.runner = null;
  state.running = false;
  state.paused = false;
  state.stepMode = false;
  state.scene.build(m);
  if (m.mode === 'parts') for (const id of placedParts) state.scene.showPart(id);
  state.scene.sync(state.world);
  if (state.ws) state.ws.highlightBlock(null);
  clearPhases();
  $('#log').innerHTML = '';
  updateRunBtn();
  updateStatus();
  state.scene.setGesture(null);
}

function makeRunner(step) {
  resetWorld();
  const r = new Runner(state.ws, state.world, {
    highlight: (id) => state.ws.highlightBlock(id),
    phase,
    log,
  });
  if (r.error) { toast(r.error); return null; }
  r.stepMode = step;
  state.runner = r;
  return r;
}

function run() {
  unlockAudio();
  if (state.running && !state.paused) { stopRun(); return; }
  if (state.runner && state.paused) {
    // 한 단계씩 하다가 이어서 실행
    state.runner.stepMode = false;
    state.stepMode = false;
    state.paused = false;
    state.running = true;
    updateRunBtn();
    return;
  }
  if (!makeRunner(false)) return;
  state.running = true;
  updateRunBtn();
}

function step() {
  unlockAudio();
  if (!state.runner || state.runner.done && state.world.status !== 'running') {
    if (!makeRunner(true)) return;
  }
  state.runner.stepMode = true;
  state.stepMode = true;
  state.running = true;
  state.paused = false;
  updateRunBtn();
}

function stopRun() {
  state.running = false;
  state.paused = false;
  if (state.ws) state.ws.highlightBlock(null);
  updateRunBtn();
}

function updateRunBtn() {
  const b = $('#runBtn');
  const active = state.running && !state.paused && !state.stepMode;
  b.textContent = active ? '■ 멈추기' : (state.paused ? '▶ 이어서 실행' : '▶ 실행');
  b.classList.toggle('stop', active);
}

let lastT = performance.now();
let statusAcc = 0;
function frame(now) {
  const dt = Math.min(0.05, (now - lastT) / 1000);
  lastT = now;
  const w = state.world;
  if (w && state.running && !state.paused) {
    w.gesture = state.gesture;
    w.update(dt);
    if (state.runner) {
      const stepDone = state.runner.advance(dt);
      if (state.runner.done && !w.busy()) w.programDone = true;
      if (stepDone && state.stepMode) { state.paused = true; updateRunBtn(); }
    }
    state.scene.sync(w);
    if (w.status !== 'running') finish();
  }
  if (w) updateSensors();
  statusAcc += dt;
  if (statusAcc > 0.25) { statusAcc = 0; updateStatus(); }
  if (state.scene && !$('#lab').hidden && (state.scene.dirty || state.running)) state.scene.render();
  requestAnimationFrame(frame);
}

function finish() {
  const w = state.world;
  const m = state.mission;
  state.running = false;
  state.paused = false;
  if (state.ws) state.ws.highlightBlock(null);
  updateRunBtn();
  updateStatus();
  if (w.status === 'success') {
    const missing = (m.requireBlocks || []).filter((t) => !state.runner || !state.runner.usedTypes.has(t));
    if (missing.length) {
      modal(`<div class="big">🤔</div><h2>도착은 했지만…</h2>
        <p>센서 없이 순서대로만 움직여서 성공했어요. 하지만 손님이 나타나는 시간이 바뀌면 또 부딪힐 거예요. <b>거리 센서(IN1)</b> 블록을 써서 로봇이 스스로 판단하게 다시 만들어 보세요.</p>
        <div class="actions"><button class="primary" data-act="close">다시 만들기</button></div>`);
      return;
    }
    showQuiz(m, w.reason);
  } else {
    const hint = m.hints && m.hints[0] ? `<p style="color:#5b6878;font-size:14px">💡 ${m.hints[0]}</p>` : '';
    modal(`<div class="big">💥</div><h2>앗, 실패했어요</h2><p>${w.reason}</p>${hint}
      <p style="font-size:14px;color:#5b6878">어느 블록에서 문제가 생겼는지 <b>⏭ 한 단계씩</b>으로 확인해 보세요.</p>
      <div class="actions"><button class="primary" data-act="retry">↺ 다시 해 보기</button></div>`);
  }
}

// ---------------- 감지 → 판단 → 구동 표시 ----------------
const phaseTimers = {};
function phase(p, text) {
  const el = document.querySelector(`.pill[data-p="${p}"]`);
  if (!el) return;
  el.classList.add('on');
  el.querySelector('small').textContent = text || '';
  clearTimeout(phaseTimers[p]);
  phaseTimers[p] = setTimeout(() => el.classList.remove('on'), 900);
}
function clearPhases() {
  for (const el of $$('.pill')) { el.classList.remove('on'); el.querySelector('small').textContent = ''; }
}
function log(text) {
  if (!text) return;
  const box = $('#log');
  const d = document.createElement('div');
  d.textContent = text;
  box.prepend(d);
  while (box.children.length > 6) box.lastChild.remove();
}

// ---------------- 센서 막대 ----------------
function buildSensors(m) {
  const box = $('#sensors');
  box.innerHTML = '';
  for (const s of m.sensorsShown || []) {
    const d = document.createElement('div');
    d.className = 'sensor';
    d.dataset.s = s;
    d.innerHTML = `<div class="row"><span>${SENSOR_INFO[s].name}</span><b>0</b></div><div class="bar"><i></i></div>`;
    box.appendChild(d);
  }
}
function updateSensors() {
  for (const d of $$('#sensors .sensor')) {
    const s = d.dataset.s;
    const v = Math.round(state.world.sensor(s));
    d.querySelector('b').textContent = v;
    d.querySelector('i').style.width = Math.min(100, (v / SENSOR_INFO[s].max) * 100) + '%';
  }
}

function updateStatus() {
  const m = state.mission;
  const box = $('#m-status');
  if (!m || !m.status || !state.world) { box.innerHTML = ''; return; }
  box.innerHTML = m.status(state.world).map((c) => `<span class="chip${c.done ? ' done' : ''}">${c.label}</span>`).join('');
}

// ---------------- 모달 ----------------
function modal(html, onAction) {
  const card = $('#modalCard');
  card.innerHTML = html;
  $('#modal').hidden = false;
  card.onclick = (e) => {
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;
    if (onAction && onAction(act, btn) === false) return;
    if (act === 'close') closeModal();
    if (act === 'retry') { closeModal(); resetWorld(); }
    if (act === 'home') { closeModal(); goHome(); }
  };
}
function closeModal() { $('#modal').hidden = true; }

function showIntro(m) {
  const dev = m.mode === 'parts'
    ? '<p style="font-size:15px">부품 카드를 누른 뒤, 알맞은 장치 칸을 눌러 넣어요.</p>'
    : `<div class="devices">
        <div class="d-sense"><b>감지 장치</b>${m.devices.sense}</div>
        <div class="d-think"><b>제어 장치</b>${m.devices.control}</div>
        <div class="d-act"><b>구동 장치</b>${m.devices.act}</div></div>`;
  modal(`<div class="sub">${m.id} · 교과서 ${m.page}</div><h2>${m.title}</h2>
    <p>${m.story}</p><div class="goalbox">🎯 <b>목표</b> ${m.goal}</div>${dev}
    <div class="actions"><button class="primary" data-act="start">시작하기</button></div>`, (act) => {
    if (act === 'start') {
      unlockAudio();
      closeModal();
      if (m.gesture) prepareGesture();
      return false;
    }
    return true;
  });
}

function showQuiz(m, reason) {
  const q = m.quiz;
  const opts = q.options.map((o, i) => `<button data-act="ans" data-i="${i}">${i + 1}. ${o}</button>`).join('');
  modal(`<div class="big">🎉</div><h2>미션 성공!</h2><p>${reason}</p>
    <hr style="border:none;border-top:1px solid #e3e8ef;margin:14px 0">
    <div class="sub">확인 문제</div><p><b>${q.q}</b></p><div class="quiz">${opts}</div><div id="quizMsg"></div>`, (act, btn) => {
    if (act !== 'ans') return true;
    const i = Number(btn.dataset.i);
    const msg = $('#quizMsg');
    if (i === q.answer) {
      btn.classList.add('right');
      state.completed.add(m.id);
      const idx = MISSIONS.indexOf(m);
      const next = MISSIONS[idx + 1];
      msg.innerHTML = `<p style="color:#146c43"><b>정답이에요!</b></p><div class="actions">
        <button data-act="retry">이 미션 다시 하기</button>
        <button data-act="home">미션 목록</button>
        ${next ? `<button class="primary" data-act="next">다음 미션: ${next.title} →</button>` : ''}</div>`;
      $('#modalCard').querySelectorAll('[data-act=ans]').forEach((b) => { b.disabled = true; });
      $('#modalCard').onclick = (e) => {
        const b = e.target.closest('[data-act]');
        if (!b) return;
        if (b.dataset.act === 'next') { closeModal(); openMission(next); }
        if (b.dataset.act === 'retry') { closeModal(); resetWorld(); }
        if (b.dataset.act === 'home') { closeModal(); goHome(); }
      };
    } else {
      btn.classList.add('wrong');
      msg.innerHTML = '<p style="color:#b42318">다시 생각해 보세요. 이번 미션에서 로봇이 어떻게 움직였는지 떠올려 봐요.</p>';
    }
    return false;
  });
}

function toast(text, ms = 3500) {
  const t = $('#toast');
  t.textContent = text;
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, ms);
}

function goHome() {
  saveProgram();
  stopRun();
  if (state.cam) state.cam.stop();
  $('#lab').hidden = true;
  $('#home').hidden = false;
  renderHome();
}

// ---------------- M1 부품 넣기 ----------------
let placedParts = new Set();
let selectedPart = null;
const ZONES = [
  { id: 'sense', name: '감지 장치', who: '사람의 눈·귀·피부처럼 주변 정보를 받아들여요' },
  { id: 'control', name: '제어 장치', who: '사람의 두뇌처럼 판단하고 명령을 내려요' },
  { id: 'act', name: '구동 장치', who: '사람의 팔·다리처럼 명령에 따라 움직여요' },
];
function renderParts(m) {
  placedParts = new Set();
  selectedPart = null;
  const el = $('#parts');
  el.innerHTML = `<h3>청소 로봇 고치기</h3><p class="tip">① 아래 부품 카드를 누르고 ② 위 장치 칸을 눌러 넣어요.</p>
    <div class="zones">${ZONES.map((z) => `<button class="zone" data-z="${z.id}"><b>${z.name}</b><small>${z.who}</small><div class="slot"></div></button>`).join('')}</div>
    <div class="tray">${m.parts.map((p) => `<button class="pcard" data-p="${p.id}"><span class="ic">${p.icon}</span><span><b>${p.name}</b><small>${p.desc}</small></span></button>`).join('')}</div>
    <div class="partsDone" hidden><p><b>부품을 모두 제자리에 넣었어요!</b> 이제 청소 로봇을 켜서 세 장치가 함께 일하는 모습을 보세요.</p>
    <button class="primary" id="demoBtn">▶ 청소 로봇 작동시키기</button></div>`;
  el.onclick = (e) => {
    const card = e.target.closest('.tray .pcard');
    const zone = e.target.closest('.zone');
    if (card) {
      selectedPart = card.dataset.p;
      el.querySelectorAll('.tray .pcard').forEach((c) => c.classList.toggle('sel', c === card));
      el.querySelectorAll('.zone').forEach((z) => z.classList.add('ready'));
      return;
    }
    if (zone && selectedPart) {
      const part = m.parts.find((p) => p.id === selectedPart);
      const card2 = el.querySelector(`.tray .pcard[data-p="${part.id}"]`);
      if (part.zone === zone.dataset.z) {
        placedParts.add(part.id);
        card2.classList.remove('sel');
        card2.classList.add('placed');
        zone.querySelector('.slot').appendChild(card2);
        state.scene.showPart(part.id);
        phase(part.zone === 'control' ? 'think' : part.zone, part.name);
        toast(`✓ ${part.name}: ${part.desc}`, 2200);
      } else {
        card2.classList.add('shake');
        setTimeout(() => card2.classList.remove('shake'), 400);
        toast(`${part.name}는 "${part.desc}". 사람의 어느 부분과 비슷한 일을 할까요?`);
      }
      selectedPart = null;
      el.querySelectorAll('.zone').forEach((z) => z.classList.remove('ready'));
      if (placedParts.size === m.parts.length) el.querySelector('.partsDone').hidden = false;
      return;
    }
    if (e.target.id === 'demoBtn') {
      resetWorld();
      state.world.demo = true;
      state.running = true;
    }
  };
}

// ---------------- M6 손동작 ----------------
function setGestureMode(mode) {
  state.gestureMode = mode;
  $('#gmCam').classList.toggle('on', mode === 'cam');
  $('#gmCard').classList.toggle('on', mode === 'card');
  $('#camBox').hidden = mode !== 'cam';
  $('#cardBox').hidden = mode !== 'card';
  setGesture('NONE', 0);
  if (mode === 'cam') prepareGesture();
  else if (state.cam) state.cam.stop();
}

function setGesture(shape, score) {
  state.gesture = shape;
  const pct = score ? ` (${Math.round(score * 100)}%)` : '';
  $('#aiResult').textContent = `AI 인식 결과: ${SHAPE_TEXT[shape]}${shape !== 'NONE' ? pct : ''}`;
  for (const b of $$('#cardBox button')) b.classList.toggle('on', b.dataset.g === shape);
  if (state.scene && state.mission && state.mission.gesture) state.scene.setGesture(shape !== 'NONE' ? SHAPE_TEXT[shape] : null);
}

async function prepareGesture() {
  if (state.gestureMode !== 'cam') return;
  if (!state.cam) state.cam = new GestureCam($('#cam'), (shape, score) => { if (state.gestureMode === 'cam') setGesture(shape, score); });
  try {
    await state.cam.start((msg) => { $('#camMsg').textContent = msg; });
  } catch (err) {
    console.warn(err);
    $('#camMsg').textContent = '';
    toast('카메라를 쓸 수 없어서 카드 모드로 바꿨어요. 카드를 눌러 손동작을 보여 주세요.', 5000);
    setGestureMode('card');
  }
}

function onHandStarted() {
  log('손 인식을 시작했어요. 카메라에 손을 보여 주세요.');
}

// ---------------- 연결 ----------------
$('#back').onclick = goHome;
$('#infoBtn').onclick = () => state.mission && showIntro(state.mission);
$('#runBtn').onclick = run;
$('#stepBtn').onclick = step;
$('#resetBtn').onclick = () => {
  stopRun();
  if (state.mission.mode === 'parts') renderParts(state.mission);
  resetWorld();
};
$('#hintBtn').onclick = () => {
  const h = state.mission.hints;
  const i = Math.min(state.hintLevel, h.length - 1);
  state.hintLevel++;
  modal(`<h2>💡 힌트 ${i + 1}</h2><p>${h[i]}</p><div class="actions">
    ${i + 1 < h.length ? '<button data-act="more">힌트 더 보기</button>' : ''}<button class="primary" data-act="close">확인</button></div>`, (act) => {
    if (act === 'more') { closeModal(); $('#hintBtn').onclick(); return false; }
    return true;
  });
};
for (const b of $$('#events button')) {
  b.onclick = () => {
    if (!state.running) { toast('먼저 ▶ 실행을 눌러 주세요.'); return; }
    state.world.trigger(b.dataset.ev);
    log(b.dataset.ev === 'clap' ? '👏 동생이 손뼉을 쳤어요!' : '🤚 동생이 로봇 머리를 쓰다듬었어요!');
  };
}
$('#gmCam').onclick = () => setGestureMode('cam');
$('#gmCard').onclick = () => setGestureMode('card');
for (const b of $$('#cardBox button')) b.onclick = () => setGesture(b.dataset.g, 0);

// 바깥 사건을 기록 (M4, M5)
const origTrigger = World.prototype.trigger;
World.prototype.trigger = function (type) {
  origTrigger.call(this, type);
  if (this === state.world) {
    if (type === 'clap') phase('sense', '소리가 커졌어요 (IN2)');
    if (type === 'pat') phase('sense', '빛이 가려졌어요 (IN3)');
  }
};

window.addEventListener('resize', () => { if (state.ws && !$('#lab').hidden) Blockly.svgResize(state.ws); });

renderHome();
requestAnimationFrame(frame);

// 점검용
window.__lab = state;
window.__Blockly = Blockly;
window.__open = (id) => openMission(MISSIONS.find((m) => m.id === id));
