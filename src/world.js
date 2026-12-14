// 가상 로봇 세계. 3D는 이 상태를 보여 주기만 하고, 판단과 움직임은 모두 여기서 계산한다.
import { beep } from './audio.js';

export const DIRS = [
  { dx: 0, dy: -1, ang: Math.PI },      // 0 북(화면 위)
  { dx: 1, dy: 0, ang: Math.PI / 2 },   // 1 동
  { dx: 0, dy: 1, ang: 0 },             // 2 남
  { dx: -1, dy: 0, ang: -Math.PI / 2 }, // 3 서
];

export const CELL_SPEED = 2.5; // 모터 100%일 때 초당 칸 수

const NOTE_NAME = { C: '도', D: '레', E: '미', F: '파', G: '솔', A: '라', B: '시' };

export class World {
  constructor(mission) {
    this.m = mission;
    this.t = 0;
    this.status = 'running'; // running | success | fail
    this.reason = '';
    this.robot = { x: 0, y: 0, dir: 1, ang: Math.PI / 2, motor: 0, led: false, buzzUntil: -1, carried: true };
    this.npcs = [];
    this.anim = null;
    this.events = [];
    this.sensorReadAt = {};
    this.handStarted = false;
    this.gesture = 'NONE';
    this.gestureScore = 0;
    this.onHandStart = null;
    this.programDone = false;
    mission.init(this);
    this.robot.ang = DIRS[this.robot.dir].ang;
  }

  busy() { return !!this.anim; }

  fail(reason) {
    if (this.status !== 'running') return;
    this.status = 'fail';
    this.reason = reason;
  }

  succeed(reason) {
    if (this.status !== 'running') return;
    this.status = 'success';
    this.reason = reason || '';
  }

  // ---- 격자 도우미 ----
  inBounds(x, y) { return x >= 0 && y >= 0 && x < this.m.scene.w && y < this.m.scene.h; }

  blocked(x, y) {
    if (!this.inBounds(x, y)) return '벽';
    for (const o of this.m.scene.objects) if (o.solid !== false && o.x === x && o.y === y) return o.name || '물건';
    for (const n of this.npcs) if (n.solid && Math.round(n.x) === x && Math.round(n.y) === y) return n.name;
    return null;
  }

  gridDistance() {
    const r = this.robot;
    const d = DIRS[r.dir];
    for (let k = 1; k <= 10; k++) {
      if (this.blocked(Math.round(r.x) + d.dx * k, Math.round(r.y) + d.dy * k)) return k * 10;
    }
    return 100;
  }

  // 동생의 손뼉·쓰다듬기 같은 바깥 사건
  trigger(type) {
    if (this.status !== 'running') return;
    if (type === 'clap') { this.lastClap = this.t; this.claps.push(this.t); }
    if (type === 'pat') { this.lastPat = this.t; this.pats.push(this.t); }
  }

  sensor(s) { return this.m.sensor ? this.m.sensor(this, s) : 0; }
  markSensorRead(s) { this.sensorReadAt[s] = this.t; }
  atGoal() { return this.m.atGoal ? this.m.atGoal(this) : false; }
  handShape() { return this.handStarted ? this.gesture : 'NONE'; }

  // ---- 블록 명령 ----
  act(type, block) {
    const r = this.robot;
    switch (type) {
      case 'move_forward': {
        const n = Number(block.getFieldValue('N'));
        this.startMove(n);
        return { text: `구동: 바퀴를 굴려 앞으로 ${n}칸` };
      }
      case 'turn': {
        const dir = block.getFieldValue('DIR');
        const from = r.ang;
        r.dir = (r.dir + (dir === 'R' ? 1 : 3)) % 4;
        // 시계 방향 회전은 각도 감소
        const to = from + (dir === 'R' ? -Math.PI / 2 : Math.PI / 2);
        this.anim = { type: 'turn', from, to, t: 0, dur: 0.4 };
        return { text: `구동: ${dir === 'R' ? '오른쪽' : '왼쪽'}으로 90도 돌기` };
      }
      case 'deliver': {
        const res = this.m.deliver ? this.m.deliver(this) : null;
        this.anim = { type: 'pause', t: 0, dur: 0.5 };
        return { text: res || '구동: 음식을 내려놓아요' };
      }
      case 'motor_go': {
        const s = Number(block.getFieldValue('SPEED'));
        r.motor = Math.max(0, Math.min(100, s));
        return { text: `구동: 양쪽 모터 앞으로 ${r.motor}%` };
      }
      case 'motor_stop':
        r.motor = 0;
        return { text: '구동: 양쪽 모터 멈춤' };
      case 'buzzer': {
        const note = block.getFieldValue('NOTE');
        r.buzzUntil = this.t + 0.45;
        this.events.push({ type: 'buzzer', t: this.t });
        beep(note);
        return { text: `출력: 버저 "${NOTE_NAME[note]}" ♪`, wait: 0.5 };
      }
      case 'led_on':
        r.led = true;
        this.events.push({ type: 'led', t: this.t });
        return { text: '출력: LED 켜기 💡' };
      case 'led_off':
        r.led = false;
        return { text: '출력: LED 끄기' };
      case 'hand_start':
        if (!this.handStarted) {
          this.handStarted = true;
          if (this.onHandStart) this.onHandStart();
        }
        return { text: '감지: 카메라로 손 인식을 시작해요', wait: 0.3 };
      default:
        return { text: '' };
    }
  }

  startMove(n) {
    const r = this.robot;
    this.anim = { type: 'move', left: n, t: 0, dur: 0.5, from: null, to: null, bump: false };
    this.nextCell();
    void r;
  }

  nextCell() {
    const a = this.anim;
    const r = this.robot;
    if (!a || a.left <= 0) { this.anim = null; return; }
    const d = DIRS[r.dir];
    const nx = Math.round(r.x) + d.dx;
    const ny = Math.round(r.y) + d.dy;
    a.from = { x: Math.round(r.x), y: Math.round(r.y) };
    a.to = { x: nx, y: ny };
    a.t = 0;
    a.left -= 1;
    const hit = this.blocked(nx, ny);
    if (hit) { a.bump = hit; a.dur = 0.35; }
  }

  update(dt) {
    if (this.status !== 'running') return;
    this.t += dt;
    const r = this.robot;
    const a = this.anim;
    if (a) {
      a.t += dt;
      const k = Math.min(1, a.t / a.dur);
      if (a.type === 'move') {
        if (a.bump) {
          const p = k < 0.5 ? k : 1 - k;
          r.x = a.from.x + (a.to.x - a.from.x) * p * 0.6;
          r.y = a.from.y + (a.to.y - a.from.y) * p * 0.6;
          if (k >= 1) {
            r.x = a.from.x; r.y = a.from.y;
            this.anim = null;
            this.fail(`${a.bump}에 부딪혔어요!`);
            return;
          }
        } else {
          // 움직이는 중에 누가 들어오면 충돌
          const hit = this.blocked(a.to.x, a.to.y);
          if (hit && k > 0.15) {
            this.anim = null;
            r.x = a.from.x; r.y = a.from.y;
            this.fail(`${hit}에 부딪혔어요!`);
            return;
          }
          r.x = a.from.x + (a.to.x - a.from.x) * k;
          r.y = a.from.y + (a.to.y - a.from.y) * k;
          if (k >= 1) { r.x = a.to.x; r.y = a.to.y; this.nextCell(); }
        }
      } else if (a.type === 'turn') {
        r.ang = a.from + (a.to - a.from) * k;
        if (k >= 1) this.anim = null;
      } else if (a.type === 'pause') {
        if (k >= 1) this.anim = null;
      }
    }
    if (this.m.update) this.m.update(this, dt);
    if (this.m.check) this.m.check(this);
  }
}
