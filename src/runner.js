// 블록을 한 개씩 실행하는 실행기. 실행 중인 블록을 강조하고,
// 감지 → 판단 → 구동 단계를 화면에 알려 준다.

const SENSOR_NAME = { IN1: '거리 센서', IN2: '소리 센서', IN3: '빛 센서' };
const SHAPE_NAME = { THUMB: '엄지 위로', FIST: '쥔손', PALM: '편손', NONE: '손 없음' };

export class Runner {
  constructor(workspace, world, hooks) {
    this.ws = workspace;
    this.world = world;
    this.hooks = hooks; // { highlight(id), phase(name, text), log(text) }
    this.wait = 0;
    this.done = false;
    this.stepMode = false;
    this.stepPending = false;
    this.error = null;
    this.usedTypes = new Set();
    const starts = workspace.getTopBlocks(true).filter((b) => b.type === 'robot_start');
    if (starts.length === 0) {
      this.error = '"▶ 시작하기 버튼을 클릭했을 때" 블록이 없어요. 꾸러미에서 꺼내 맨 위에 놓아 주세요.';
      this.done = true;
      return;
    }
    if (starts.length > 1) {
      this.error = '시작 블록이 2개 있어요. 하나만 남겨 주세요.';
      this.done = true;
      return;
    }
    this.start = starts[0];
    for (const b of this.start.getDescendants(false)) if (b.isEnabled()) this.usedTypes.add(b.type);
    this.gen = this.chain(this.start.getNextBlock());
  }

  *chain(block) {
    while (block) {
      if (block.isEnabled()) yield* this.exec(block);
      block = block.getNextBlock();
    }
  }

  *exec(b) {
    const h = this.hooks;
    const w = this.world;
    h.highlight(b.id);
    switch (b.type) {
      case 'repeat_forever':
        while (true) {
          yield* this.chain(b.getInputTargetBlock('DO'));
          h.highlight(b.id);
          yield { tick: true };
        }
      case 'repeat_n': {
        const n = Number(b.getFieldValue('N'));
        for (let i = 0; i < n; i++) {
          yield* this.chain(b.getInputTargetBlock('DO'));
          h.highlight(b.id);
          yield { tick: true };
        }
        return;
      }
      case 'repeat_until_goal': {
        let guard = 0;
        while (!w.atGoal()) {
          yield* this.chain(b.getInputTargetBlock('DO'));
          h.highlight(b.id);
          yield { tick: true };
          if (++guard > 2000) return;
        }
        h.log('목적지에 도착해서 반복을 끝냈어요.');
        return;
      }
      case 'robot_if':
      case 'robot_ifelse': {
        const cond = b.getInputTargetBlock('COND');
        const ok = this.evalCond(cond);
        yield { wait: 0.05, step: true };
        if (ok) yield* this.chain(b.getInputTargetBlock('DO'));
        else if (b.type === 'robot_ifelse') yield* this.chain(b.getInputTargetBlock('ELSE'));
        return;
      }
      case 'robot_wait': {
        const s = Number(b.getFieldValue('SEC'));
        h.log(`${s}초 기다려요.`);
        yield { wait: s };
        return;
      }
      default: {
        const res = w.act(b.type, b);
        if (res && res.text) {
          h.phase('act', res.text);
          h.log(res.text);
        }
        yield { wait: (res && res.wait) || 0.05 };
      }
    }
  }

  evalCond(cond) {
    const h = this.hooks;
    if (!cond) {
      h.phase('think', '조건이 비어 있어요 → 거짓');
      h.log('⚠️ "만일" 블록의 빈칸에 조건 블록을 넣어 주세요.');
      return false;
    }
    if (cond.type === 'sensor_compare') {
      const s = cond.getFieldValue('SENSOR');
      const op = cond.getFieldValue('OP');
      const v = Number(cond.getFieldValue('VAL'));
      const val = Math.round(this.world.sensor(s));
      const ok = op === 'GT' ? val > v : val < v;
      h.phase('sense', `${SENSOR_NAME[s]} ${s} = ${val}`);
      h.phase('think', `${val} ${op === 'GT' ? '>' : '<'} ${v} → ${ok ? '참' : '거짓'}`);
      h.log(`감지: ${s}=${val} / 판단: ${val} ${op === 'GT' ? '>' : '<'} ${v} 는 ${ok ? '참' : '거짓'}`);
      this.world.markSensorRead(s);
      return ok;
    }
    if (cond.type === 'hand_is') {
      const want = cond.getFieldValue('SHAPE');
      const got = this.world.handShape();
      const ok = want === got;
      h.phase('sense', `카메라: ${SHAPE_NAME[got]}`);
      h.phase('think', `AI 인식 결과가 ${SHAPE_NAME[want]}? → ${ok ? '참' : '거짓'}`);
      h.log(`감지: 카메라 / 판단(AI): ${SHAPE_NAME[got]} = ${SHAPE_NAME[want]}? ${ok ? '참' : '거짓'}`);
      return ok;
    }
    return false;
  }

  // dt 초만큼 실행을 진행한다. 한 단계 실행이 끝나면 true를 돌려준다.
  advance(dt) {
    if (this.done) return false;
    if (this.world.busy()) return false;
    if (this.wait > 0) {
      this.wait -= dt;
      if (this.wait > 0) return false;
    }
    if (this.stepPending) {
      this.stepPending = false;
      return true;
    }
    for (let guard = 0; guard < 200; guard++) {
      const r = this.gen.next();
      if (r.done) {
        this.done = true;
        this.hooks.highlight(null);
        return this.stepMode;
      }
      const y = r.value;
      if (y.tick) return false;
      this.wait = y.wait || 0;
      if (this.stepMode) this.stepPending = true;
      return false;
    }
    return false;
  }
}
