// 미션 정의. 교과서 7단원(106~119쪽)과 같은 센서 포트·기준값을 쓴다.
import { CELL_SPEED } from './world.js';

const lerpKeys = (keys, t) => {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    const [t1, v1] = keys[i];
    const [t0, v0] = keys[i - 1];
    if (t <= t1) return v0 + (v1 - v0) * ((t - t0) / (t1 - t0));
  }
  return keys[keys.length - 1][1];
};

const noise = (w, s, amp) => Math.sin(w.t * 7.3 + s) * amp + Math.sin(w.t * 3.1 + s * 2) * amp * 0.5;

const stdOutputs = ['buzzer', 'led_on', 'led_off'];

// ---------- M1 로봇 해부하기 ----------
const m1 = {
  id: 'M1',
  lesson: 1,
  page: '108~109쪽',
  title: '로봇 해부하기',
  mode: 'parts',
  robotName: '청소 로봇',
  story: '거실 청소 로봇이 고장 나서 부품이 모두 빠져 버렸어요. 부품이 사람의 어느 부분과 같은 일을 하는지 생각하며 제자리에 넣어 주세요.',
  goal: '부품 6개를 감지 장치·제어 장치·구동 장치로 알맞게 나누기',
  parts: [
    { id: 'dist', name: '거리 센서', desc: '앞 물체까지 거리를 재요', zone: 'sense', icon: '📡' },
    { id: 'dust', name: '먼지 감지 센서', desc: '바닥의 먼지를 알아채요', zone: 'sense', icon: '🔍' },
    { id: 'bumper', name: '충돌 범퍼', desc: '부딪히면 눌려서 알려 줘요', zone: 'sense', icon: '🛡️' },
    { id: 'board', name: '제어 보드', desc: '정보를 받아 판단하고 명령해요', zone: 'control', icon: '🧠' },
    { id: 'wheel', name: '바퀴 모터', desc: '바퀴를 굴려 움직여요', zone: 'act', icon: '⚙️' },
    { id: 'brush', name: '회전 솔 모터', desc: '솔을 돌려 먼지를 쓸어요', zone: 'act', icon: '🌀' },
  ],
  scene: {
    w: 7, h: 6, floor: '#e9dcc6',
    objects: [
      { kind: 'sofa', x: 0, y: 0, name: '소파' }, { kind: 'sofa', x: 1, y: 0, name: '소파' },
      { kind: 'table', x: 4, y: 3, name: '탁자' },
      { kind: 'plant', x: 6, y: 5, name: '화분' },
    ],
  },
  robotKind: 'cleaner',
  sensorsShown: ['IN1'],
  init(w) {
    w.robot.x = 1; w.robot.y = 4; w.robot.dir = 1;
    w.demo = false;
  },
  sensor(w, s) { return s === 'IN1' ? w.gridDistance() : 0; },
  update(w) {
    if (!w.demo || w.anim) return;
    if (w.t > 14) { w.succeed('청소 로봇이 감지 → 판단 → 구동을 되풀이하며 방을 청소했어요.'); return; }
    const d = w.gridDistance();
    w.markSensorRead('IN1');
    w.onPhase && w.onPhase('sense', `거리 센서 IN1 = ${d}`);
    if (d <= 10) {
      w.onPhase && w.onPhase('think', '앞이 막혔다 → 방향을 바꾸자');
      const from = w.robot.ang;
      w.robot.dir = (w.robot.dir + 1) % 4;
      w.anim = { type: 'turn', from, to: from - Math.PI / 2, t: 0, dur: 0.5 };
      w.onPhase && w.onPhase('act', '바퀴 모터: 오른쪽으로 돌기');
    } else {
      w.onPhase && w.onPhase('think', '앞이 비었다 → 앞으로 가자');
      w.anim = { type: 'move', left: 1, t: 0, dur: 0.55 };
      w.nextCell();
      w.onPhase && w.onPhase('act', '바퀴 모터 + 솔 모터: 앞으로 1칸 청소');
    }
  },
  hints: [
    '사람의 눈·귀·피부처럼 주변 정보를 받아들이는 부품은 감지 장치예요.',
    '사람의 두뇌처럼 판단하는 부품은 하나뿐이에요. 팔·다리처럼 움직이는 부품은 구동 장치예요.',
  ],
  quiz: {
    q: '사람의 눈·귀·피부처럼 빛, 소리, 촉감 같은 주변 정보를 받아들이는 로봇의 장치는?',
    options: ['감지 장치', '제어 장치', '구동 장치'],
    answer: 0,
  },
};

// ---------- M2 음식 배달 로봇 ----------
const m2 = {
  id: 'M2',
  lesson: 1,
  page: '109쪽',
  title: '음식 배달 로봇',
  robotName: '서빙 로봇',
  story: '식당 주방에서 만든 음식을 3번 테이블 손님께 가져다드려야 해요. 서빙 로봇에게 갈 길을 순서대로 알려 주세요.',
  goal: '3번 테이블 바로 옆 칸까지 가서 "음식 내려놓기"',
  devices: { sense: '(이번 미션에서는 쓰지 않아요)', control: '명령을 순서대로 실행', act: '바퀴 모터' },
  toolbox: ['robot_start', 'move_forward', 'turn', 'deliver', 'repeat_n'],
  scene: {
    w: 7, h: 6, floor: '#f1e6d2',
    objects: [
      { kind: 'counter', x: 0, y: 5, name: '주방 조리대' },
      { kind: 'table', x: 3, y: 3, name: '1번 테이블', label: '1번' },
      { kind: 'table', x: 5, y: 4, name: '2번 테이블', label: '2번' },
      { kind: 'table', x: 5, y: 1, name: '3번 테이블', label: '3번', target: true },
      { kind: 'plant', x: 0, y: 0, name: '화분' },
    ],
  },
  robotKind: 'server',
  sensorsShown: [],
  init(w) { w.robot.x = 1; w.robot.y = 5; w.robot.dir = 0; w.delivered = false; },
  deliver(w) {
    const x = Math.round(w.robot.x), y = Math.round(w.robot.y);
    if (Math.abs(x - 5) + Math.abs(y - 1) === 1) {
      w.delivered = true;
      w.robot.carried = false;
      return '구동: 3번 테이블에 음식을 내려놓았어요';
    }
    w.fail('여기는 3번 테이블 바로 옆이 아니에요. 음식을 잘못된 곳에 내려놓았어요.');
    return '음식을 내려놓았어요';
  },
  check(w) {
    if (w.delivered && !w.anim) w.succeed('명령을 순서대로 실행해서 3번 테이블에 음식을 배달했어요!');
    else if (w.programDone && !w.anim && !w.delivered) w.fail('명령이 모두 끝났지만 음식을 배달하지 못했어요.');
  },
  hints: [
    '로봇은 지금 위쪽(북쪽)을 보고 있어요. 3번 테이블까지 몇 칸 올라가고 몇 칸 옆으로 가야 할지 격자를 세어 보세요.',
    '예: 앞으로 4칸 → 오른쪽으로 돌기 → 앞으로 3칸 → 음식 내려놓기',
  ],
  quiz: {
    q: '같은 블록이라도 실행하는 순서를 바꾸면 로봇은 어떻게 될까요?',
    options: ['다른 곳으로 가서 결과가 달라진다', '결과는 항상 같다', '로봇이 스스로 순서를 고친다'],
    answer: 0,
  },
};

// ---------- M3 길이 막혔다 ----------
const customerPos = (t) => {
  if (t < 0.4) return { x: 3, y: 0 };
  if (t < 0.8) return { x: 3, y: (t - 0.4) / 0.4 * 2 };
  if (t < 4.6) return { x: 3, y: 2 };
  if (t < 5.0) return { x: 3, y: 2 + (t - 4.6) / 0.4 * 2 };
  return { x: 3, y: 4 };
};

const m3 = {
  id: 'M3',
  lesson: 1,
  page: '109쪽',
  title: '길이 막혔어요',
  robotName: '서빙 로봇',
  story: '이번에는 통로 중간에 손님이 갑자기 지나가다 멈춰 서요. 손님이 언제 비킬지 모르니 순서대로 명령하는 것만으로는 부딪히고 말아요. 거리 센서(IN1)로 앞을 살피며 가게 해 주세요.',
  goal: '손님과 부딪히지 않고 3번 테이블 앞까지 가서 "음식 내려놓기" (거리 센서 사용)',
  devices: { sense: '거리 센서 IN1 (앞 물체까지 거리)', control: '"만일 IN1 < 20" 판단', act: '바퀴 모터' },
  toolbox: ['robot_start', 'repeat_until_goal', 'robot_ifelse',
    { type: 'sensor_compare', fields: { SENSOR: 'IN1', OP: 'LT', VAL: 20 } },
    'move_forward', 'robot_wait', 'deliver'],
  requireBlocks: ['sensor_compare'],
  scene: {
    w: 8, h: 5, floor: '#f1e6d2',
    objects: [
      { kind: 'table', x: 1, y: 0, name: '테이블' }, { kind: 'table', x: 1, y: 4, name: '테이블' },
      { kind: 'table', x: 5, y: 0, name: '테이블' }, { kind: 'table', x: 5, y: 4, name: '테이블' },
      { kind: 'table', x: 7, y: 2, name: '3번 테이블', label: '3번', target: true },
    ],
  },
  robotKind: 'server',
  sensorsShown: ['IN1'],
  init(w) {
    w.robot.x = 0; w.robot.y = 2; w.robot.dir = 1; w.delivered = false;
    w.npcs = [{ id: 'customer', kind: 'customer', name: '손님', solid: true, x: 3, y: 0 }];
  },
  update(w) { Object.assign(w.npcs[0], customerPos(w.t)); },
  sensor(w, s) { return s === 'IN1' ? w.gridDistance() : 0; },
  atGoal(w) { return Math.round(w.robot.x) === 6 && Math.round(w.robot.y) === 2 && !w.anim; },
  deliver(w) {
    if (Math.round(w.robot.x) === 6 && Math.round(w.robot.y) === 2) {
      w.delivered = true; w.robot.carried = false;
      return '구동: 3번 테이블에 음식을 내려놓았어요';
    }
    w.fail('여기는 3번 테이블 바로 앞이 아니에요.');
    return '';
  },
  check(w) {
    if (w.delivered && !w.anim) w.succeed('거리 센서로 손님을 감지하고, 기다릴지 갈지 판단해서 무사히 배달했어요!');
    else if (w.programDone && !w.anim && !w.delivered) w.fail('명령이 모두 끝났지만 음식을 배달하지 못했어요.');
  },
  hints: [
    '앞에 손님이 바로 붙어 있으면 IN1 값은 10이에요. "만일 IN1 < 20 이라면" 기다리고, 아니면 앞으로 1칸 가게 해 보세요.',
    '목적지에 도착할 때까지 반복하기 { 만일 IN1 < 20 이라면 1초 기다리기, 아니면 앞으로 1칸 } 다음에 음식 내려놓기',
  ],
  quiz: {
    q: '서빙 로봇이 손님과 부딪히지 않을 수 있었던 까닭으로 알맞은 것은?',
    options: ['거리 센서로 감지하고 제어 장치가 판단했기 때문', '바퀴가 더 빨라졌기 때문', '명령 블록을 많이 썼기 때문'],
    answer: 0,
  },
};

// ---------- M4, M5 소셜 로봇 (교과서 111~114쪽) ----------
const kidKeys = [[0, 3], [2, 6], [5, 6], [7, 10], [10, 10], [12, 13], [15, 13]];

const socialBase = (extra) => ({
  robotName: '소셜 로봇',
  scene: {
    w: 16, h: 3, floor: '#dfe9f3', follow: 9,
    objects: [
      { kind: 'sofa', x: 4, y: 0, solid: false }, { kind: 'sofa', x: 5, y: 0, solid: false },
      { kind: 'shelf', x: 9, y: 2, solid: false }, { kind: 'plant', x: 14, y: 0, solid: false },
      { kind: 'tv', x: 15, y: 2, solid: false },
    ],
  },
  robotKind: 'social',
  duration: 15,
  init(w) {
    w.robot.x = 0; w.robot.y = 1; w.robot.dir = 1;
    w.npcs = [{ id: 'kid', kind: 'kid', name: '동생', solid: false, x: 3, y: 1 }];
    w.maxMoved = 0;
    w.lastClap = -99; w.lastPat = -99;
    w.claps = []; w.pats = [];
    w.scriptEvents = extra.events ? extra.events.map((e) => ({ ...e })) : [];
  },
  sensor(w, s) {
    if (s === 'IN1') return Math.max(0, Math.min(100, (w.npcs[0].x - w.robot.x) * 10));
    if (s === 'IN2') return w.t - w.lastClap < 0.8 ? 200 + noise(w, 1, 10) : 25 + noise(w, 1, 8);
    if (s === 'IN3') return w.t - w.lastPat < 0.8 ? 40 + noise(w, 2, 5) : 280 + noise(w, 2, 12);
    return 0;
  },
  update(w, dt) {
    w.npcs[0].x = lerpKeys(kidKeys, w.t);
    const r = w.robot;
    r.x += (r.motor / 100) * CELL_SPEED * dt;
    w.maxMoved = Math.max(w.maxMoved, r.x);
    for (const e of w.scriptEvents) {
      if (!e.done && w.t >= e.t) { e.done = true; w.trigger(e.type); }
    }
  },
  check(w) {
    const gap = w.npcs[0].x - w.robot.x;
    if (gap < 0.5) { w.robot.motor = 0; w.fail('동생과 부딪혔어요! 가까워지면 멈추게 해 주세요.'); return; }
    if (w.robot.x > 14.2) { w.fail('벽에 부딪혔어요!'); return; }
    if (w.t >= this.duration) {
      if (w.maxMoved < 1) { w.fail('로봇이 움직이지 않았어요. 동생이 멀어지면 따라가게 해 주세요.'); return; }
      if (gap > 4.5) { w.fail(`동생을 놓쳤어요. (마지막 거리 ${Math.round(gap * 10)})`); return; }
      if (extra.checkEvents) {
        const msg = extra.checkEvents(w);
        if (msg) { w.fail(msg); return; }
      }
      w.succeed(extra.successText);
    }
  },
});

const respondedTo = (w, list, type, win) => list.every((t0) => w.events.some((e) => e.type === type && e.t >= t0 - 0.05 && e.t <= t0 + win));

const m4 = {
  id: 'M4',
  lesson: 2,
  page: '111~113쪽',
  title: '따라오는 친구 로봇',
  story: '집에 혼자 있는 동생이 심심해해요. 동생이 걸어가면 졸졸 따라가고, 가까이 다가가면 멈추는 친구 로봇을 만들어 주세요. 교과서처럼 거리 센서는 IN1 포트에 연결되어 있어요.',
  goal: '15초 동안 동생과 부딪히지 않고 따라가기 (멀어지면 이동, 가까우면 멈춤)',
  devices: { sense: '거리 센서 IN1', control: '"IN1 > 20" 판단', act: '왼쪽·오른쪽 모터' },
  toolbox: ['robot_start', 'repeat_forever', 'robot_ifelse',
    { type: 'sensor_compare', fields: { SENSOR: 'IN1', OP: 'GT', VAL: 20 } },
    'motor_go', 'motor_stop'],
  sensorsShown: ['IN1'],
  ...socialBase({ successText: '거리 센서 값이 20보다 크면 움직이고, 작으면 멈추면서 동생을 잘 따라갔어요!' }),
  status(w) {
    return [{ label: `남은 시간 ${Math.max(0, Math.ceil(15 - w.t))}초`, done: false, plain: true }];
  },
  hints: [
    '동생이 멀어지면 거리 센서(IN1) 값이 커지고, 가까워지면 작아져요. 값이 20보다 클 때만 모터를 돌려 보세요.',
    '계속 반복하기 { 만일 IN1 > 20 이라면 모터 회전하기 양쪽 앞으로 50% 계속, 아니면 양쪽 모터 멈추기 }',
  ],
  quiz: {
    q: '따라오기 로봇에서 "거리 센서 값이 20보다 큰가?"를 따져 보고 모터에 명령을 내리는 장치는?',
    options: ['제어 장치', '감지 장치', '구동 장치'],
    answer: 0,
  },
};

const m5 = {
  id: 'M5',
  lesson: 2,
  page: '113~114쪽',
  title: '놀아 주는 소셜 로봇',
  story: '동생이 손뼉을 치면 노래를 들려주고, 머리를 쓰다듬으면 꼬리 LED가 반짝이게 해 주세요. 따라오기 기능도 그대로 있어야 해요. 소리 센서는 IN2, 빛 센서는 IN3, LED는 OUT3에 연결되어 있어요. 아래 버튼으로 직접 손뼉을 치거나 쓰다듬을 수도 있어요.',
  goal: '따라가기 + 손뼉(IN2 > 150)이면 버저 + 쓰다듬기(IN3 < 100)이면 LED 켜기',
  devices: { sense: '거리 IN1, 소리 IN2, 빛 IN3', control: '세 가지 "만일" 판단', act: '모터, 버저, LED' },
  toolbox: ['robot_start', 'repeat_forever', 'robot_if', 'robot_ifelse',
    { type: 'sensor_compare', fields: { SENSOR: 'IN1', OP: 'GT', VAL: 20 } },
    { type: 'sensor_compare', fields: { SENSOR: 'IN2', OP: 'GT', VAL: 150 } },
    { type: 'sensor_compare', fields: { SENSOR: 'IN3', OP: 'LT', VAL: 100 } },
    'motor_go', 'motor_stop', 'repeat_n', ...stdOutputs, 'robot_wait'],
  sensorsShown: ['IN1', 'IN2', 'IN3'],
  eventButtons: true,
  ...socialBase({
    events: [{ t: 4.0, type: 'clap' }, { t: 9.2, type: 'pat' }],
    successText: '세 가지 센서를 동시에 판단해서 따라가고, 노래하고, LED를 반짝였어요!',
    checkEvents(w) {
      if (!respondedTo(w, w.claps, 'buzzer', 1.6)) return '동생이 손뼉을 쳤는데 버저가 울리지 않았어요. (IN2 > 150)';
      if (!respondedTo(w, w.pats, 'led', 1.8)) return '동생이 머리를 쓰다듬었는데 LED가 켜지지 않았어요. (IN3 < 100)';
      return null;
    },
  }),
  status(w) {
    const clapOk = w.claps.length > 0 && respondedTo(w, w.claps, 'buzzer', 1.6);
    const patOk = w.pats.length > 0 && respondedTo(w, w.pats, 'led', 1.8);
    return [
      { label: `따라가기 (남은 시간 ${Math.max(0, Math.ceil(15 - w.t))}초)`, done: false, plain: true },
      { label: '👏 손뼉 → 버저', done: clapOk },
      { label: '🤚 쓰다듬기 → LED', done: patOk },
    ];
  },
  hints: [
    '"계속 반복하기" 안에 "만일" 블록을 3개 차례로 넣어요. 따라가기, 소리, 빛 순서예요.',
    '만일 IN2 > 150 이라면 { 버저 울리기 파, 버저 울리기 레 } / 만일 IN3 < 100 이라면 { LED 켜기, 1초 기다리기, LED 끄기 }',
  ],
  quiz: {
    q: '동생의 손뼉 소리를 알아채는 센서는 무엇일까요?',
    options: ['소리 센서 (IN2)', '빛 센서 (IN3)', '거리 센서 (IN1)'],
    answer: 0,
  },
};

// ---------- M6 신호등이 고장 났어요 (교과서 115~117쪽) ----------
const LOOP = { x0: 1, y0: 1, x1: 11, y1: 7 };
const loopLen = 2 * ((LOOP.x1 - LOOP.x0) + (LOOP.y1 - LOOP.y0));
const loopPos = (s) => {
  const W = LOOP.x1 - LOOP.x0, H = LOOP.y1 - LOOP.y0;
  s = ((s % loopLen) + loopLen) % loopLen;
  if (s < W) return { x: LOOP.x0 + s, y: LOOP.y1, ang: Math.PI / 2 };
  s -= W;
  if (s < H) return { x: LOOP.x1, y: LOOP.y1 - s, ang: Math.PI };
  s -= H;
  if (s < W) return { x: LOOP.x1 - s, y: LOOP.y0, ang: -Math.PI / 2 };
  s -= W;
  return { x: LOOP.x0, y: LOOP.y0 + s, ang: 0 };
};

const GESTURE_RULE = {
  THUMB: { label: '👍 엄지 위로 → 50%로 출발', ok: (m) => m >= 40 },
  FIST: { label: '✊ 쥔손 → 20%로 천천히', ok: (m) => m > 0 && m <= 30 },
  PALM: { label: '✋ 편손 → 멈추기', ok: (m) => m === 0 },
};

const m6 = {
  id: 'M6',
  lesson: 3,
  page: '115~117쪽',
  title: '신호등이 고장 났어요',
  robotName: '자율주행 자동차',
  story: '도로의 신호등이 고장 나서 경찰관이 손으로 신호를 보내고 있어요. 운전자가 없는 자율주행 자동차가 카메라와 인공지능으로 경찰관의 손동작을 알아보고 따르게 해 주세요. 내가 경찰관이 되어 태블릿 카메라에 손동작을 보여 줘요.',
  goal: '세 가지 손동작에 맞게 속도 바꾸기: 엄지 위로 50%, 쥔손 20%, 편손 멈춤',
  devices: { sense: '카메라', control: '인공지능 손동작 인식 + 판단', act: '왼쪽·오른쪽 모터' },
  toolbox: ['robot_start', 'hand_start', 'repeat_forever', 'robot_if',
    { type: 'hand_is', fields: { SHAPE: 'THUMB' } },
    { type: 'hand_is', fields: { SHAPE: 'FIST' } },
    { type: 'hand_is', fields: { SHAPE: 'PALM' } },
    { type: 'motor_go', fields: { SPEED: 50 } },
    { type: 'motor_go', fields: { SPEED: 20 } },
    'motor_stop'],
  scene: {
    w: 13, h: 9, floor: '#cfe3c3', road: LOOP,
    objects: [
      { kind: 'building', x: 4, y: 4, solid: false }, { kind: 'building', x: 7, y: 4, solid: false },
      { kind: 'tree', x: 5, y: 3, solid: false }, { kind: 'tree', x: 8, y: 5, solid: false },
      { kind: 'signal', x: 6.8, y: 7.8, solid: false },
    ],
  },
  robotKind: 'car',
  sensorsShown: [],
  gesture: true,
  init(w) {
    w.s = 2;
    const p = loopPos(w.s);
    w.robot.x = p.x; w.robot.y = p.y; w.robot.dir = 1;
    w.npcs = [{ id: 'police', kind: 'police', name: '경찰관', solid: false, x: 6, y: 8.1 }];
    w.checks = { THUMB: false, FIST: false, PALM: false };
    w.holdShape = 'NONE'; w.hold = 0;
  },
  update(w, dt) {
    w.s += (w.robot.motor / 100) * CELL_SPEED * 0.6 * dt;
    const p = loopPos(w.s);
    w.robot.x = p.x; w.robot.y = p.y;
    // 모서리에서 부드럽게 회전
    let d = p.ang - w.robot.ang;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    w.robot.ang += d * Math.min(1, dt * 8);
    const g = w.handShape();
    if (g === w.holdShape) w.hold += dt; else { w.holdShape = g; w.hold = 0; }
    if (g !== 'NONE' && w.hold > 1.0 && GESTURE_RULE[g].ok(w.robot.motor)) w.checks[g] = true;
  },
  check(w) {
    if (w.checks.THUMB && w.checks.FIST && w.checks.PALM) w.succeed('카메라(감지)가 본 손동작을 인공지능이 알아보고(제어), 모터(구동)가 속도를 바꿨어요!');
  },
  status(w) {
    return ['THUMB', 'FIST', 'PALM'].map((k) => ({ label: GESTURE_RULE[k].label, done: w.checks[k] }));
  },
  hints: [
    '먼저 "손 인식 시작하기"를 하고, "계속 반복하기" 안에서 손 모양마다 "만일" 블록을 하나씩 만들어 보세요.',
    '계속 반복하기 { 만일 엄지 위로 → 모터 50%, 만일 쥔손 → 모터 20%, 만일 편손 → 양쪽 모터 멈추기 }',
  ],
  quiz: {
    q: '자율주행 자동차가 경찰관의 손 모양이 "편손"인지 알아내는 데 쓴 기술은?',
    options: ['인공지능 (손동작 인식)', '거리 센서', '버저'],
    answer: 0,
  },
};

export const MISSIONS = [m1, m2, m3, m4, m5, m6];
export const LESSONS = [
  { n: 1, title: '1차시 · 로봇의 구조와 작동 원리', page: '106~109쪽' },
  { n: 2, title: '2차시 · 센서 기술을 활용한 소셜 로봇', page: '110~114쪽' },
  { n: 3, title: '3차시 · 인공지능을 활용한 자율주행 자동차', page: '115~117쪽' },
];
