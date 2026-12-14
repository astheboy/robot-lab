// 엔트리 교과형 블록과 비슷한 이름·색으로 만든 로봇 명령 블록
import * as Blockly from 'blockly/core';
import * as Ko from 'blockly/msg/ko';

Blockly.setLocale(Ko);

const FLOW = '#4a90d9';
const MOVE = '#e07b39';
const SENSE = '#2fa37a';
const OUT = '#c0569b';
const AI = '#7b5cd6';
const START = '#3a9b3a';

const defs = [
  {
    type: 'robot_start',
    message0: '▶ 시작하기 버튼을 클릭했을 때',
    nextStatement: null,
    colour: START,
    hat: 'cap',
    tooltip: '실행 버튼을 누르면 이 아래 블록부터 차례대로 실행돼요.',
  },
  {
    type: 'repeat_forever',
    message0: '계속 반복하기 %1',
    args0: [{ type: 'input_statement', name: 'DO' }],
    previousStatement: null,
    colour: FLOW,
    tooltip: '안에 있는 블록을 끝없이 반복해요.',
  },
  {
    type: 'repeat_n',
    message0: '%1 번 반복하기 %2',
    args0: [
      { type: 'field_number', name: 'N', value: 2, min: 1, max: 20, precision: 1 },
      { type: 'input_statement', name: 'DO' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: FLOW,
  },
  {
    type: 'repeat_until_goal',
    message0: '목적지에 도착할 때까지 반복하기 %1',
    args0: [{ type: 'input_statement', name: 'DO' }],
    previousStatement: null,
    nextStatement: null,
    colour: FLOW,
  },
  {
    type: 'robot_if',
    message0: '만일 %1 (이)라면 %2',
    args0: [
      { type: 'input_value', name: 'COND', check: 'Boolean' },
      { type: 'input_statement', name: 'DO' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: FLOW,
  },
  {
    type: 'robot_ifelse',
    message0: '만일 %1 (이)라면 %2 아니면 %3',
    args0: [
      { type: 'input_value', name: 'COND', check: 'Boolean' },
      { type: 'input_statement', name: 'DO' },
      { type: 'input_statement', name: 'ELSE' },
    ],
    previousStatement: null,
    nextStatement: null,
    colour: FLOW,
  },
  {
    type: 'robot_wait',
    message0: '%1 초 기다리기',
    args0: [{ type: 'field_number', name: 'SEC', value: 1, min: 0.1, max: 10, precision: 0.1 }],
    previousStatement: null,
    nextStatement: null,
    colour: FLOW,
  },
  {
    type: 'move_forward',
    message0: '앞으로 %1 칸 이동하기',
    args0: [{ type: 'field_number', name: 'N', value: 1, min: 1, max: 10, precision: 1 }],
    previousStatement: null,
    nextStatement: null,
    colour: MOVE,
  },
  {
    type: 'turn',
    message0: '%1 으로 돌기',
    args0: [{ type: 'field_dropdown', name: 'DIR', options: [['왼쪽', 'L'], ['오른쪽', 'R']] }],
    previousStatement: null,
    nextStatement: null,
    colour: MOVE,
  },
  {
    type: 'deliver',
    message0: '음식 내려놓기',
    previousStatement: null,
    nextStatement: null,
    colour: MOVE,
  },
  {
    type: 'motor_go',
    message0: '모터 회전하기 양쪽 앞으로 %1 %% 계속',
    args0: [{ type: 'field_number', name: 'SPEED', value: 50, min: 0, max: 100, precision: 10 }],
    previousStatement: null,
    nextStatement: null,
    colour: MOVE,
  },
  {
    type: 'motor_stop',
    message0: '양쪽 모터 멈추기',
    previousStatement: null,
    nextStatement: null,
    colour: MOVE,
  },
  {
    type: 'buzzer',
    message0: '버저 울리기 음: %1',
    args0: [{
      type: 'field_dropdown', name: 'NOTE',
      options: [['도', 'C'], ['레', 'D'], ['미', 'E'], ['파', 'F'], ['솔', 'G'], ['라', 'A'], ['시', 'B']],
    }],
    previousStatement: null,
    nextStatement: null,
    colour: OUT,
  },
  {
    type: 'led_on',
    message0: 'LED 켜기 OUT3',
    previousStatement: null,
    nextStatement: null,
    colour: OUT,
  },
  {
    type: 'led_off',
    message0: 'LED 끄기 OUT3',
    previousStatement: null,
    nextStatement: null,
    colour: OUT,
  },
  {
    type: 'sensor_compare',
    message0: '%1 %2 %3',
    args0: [
      { type: 'field_dropdown', name: 'SENSOR', options: [['IN1 거리 센서', 'IN1'], ['IN2 소리 센서', 'IN2'], ['IN3 빛 센서', 'IN3']] },
      { type: 'field_dropdown', name: 'OP', options: [['>', 'GT'], ['<', 'LT']] },
      { type: 'field_number', name: 'VAL', value: 20, min: 0, max: 1000, precision: 1 },
    ],
    output: 'Boolean',
    inputsInline: true,
    colour: SENSE,
    tooltip: '센서 값을 숫자와 비교해요. 맞으면 참, 아니면 거짓이에요.',
  },
  {
    type: 'hand_start',
    message0: '🎥 손 인식 시작하기',
    previousStatement: null,
    nextStatement: null,
    colour: AI,
  },
  {
    type: 'hand_is',
    message0: '1번째 손의 모양이 %1 인가?',
    args0: [{ type: 'field_dropdown', name: 'SHAPE', options: [['👍 엄지 위로', 'THUMB'], ['✊ 쥔손', 'FIST'], ['✋ 편손', 'PALM']] }],
    output: 'Boolean',
    colour: AI,
  },
];

Blockly.defineBlocksWithJsonArray(defs);

export function makeToolbox(types) {
  return {
    kind: 'flyoutToolbox',
    contents: types.map((t) => (typeof t === 'string' ? { kind: 'block', type: t } : { kind: 'block', ...t })),
  };
}

export function createWorkspace(el, toolbox) {
  const ws = Blockly.inject(el, {
    toolbox,
    trashcan: true,
    zoom: { controls: true, startScale: 1.0, maxScale: 1.6, minScale: 0.6, pinch: true },
    move: { scrollbars: true, drag: true, wheel: true },
    grid: { spacing: 24, length: 2, colour: '#e3e8ef', snap: true },
    renderer: 'zelos',
    sounds: false,
    media: './blockly-media/',
  });
  return ws;
}

export { Blockly };
