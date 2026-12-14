// Three.js 3D 장면. 저사양 태블릿(Galaxy Tab S6 Lite)을 위해 그림자·안티에일리어싱을 끄고 1배율로 그린다.
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

const mat = (color, extra = {}) => new THREE.MeshLambertMaterial({ color, ...extra });
const box = (w, h, d, color) => new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat(color));
const cyl = (rt, rb, h, color, seg = 16) => new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat(color));
const sphere = (r, color) => new THREE.Mesh(new THREE.SphereGeometry(r, 14, 10), mat(color));

function labelSprite(text, { bg = '#ffffff', fg = '#1d2733', size = 48 } = {}) {
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d');
  ctx.font = `bold ${size}px sans-serif`;
  const w = Math.ceil(ctx.measureText(text).width) + size;
  c.width = w; c.height = size * 1.6;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.fillStyle = bg;
  const r = size * 0.4;
  ctx.beginPath();
  ctx.roundRect(0, 0, c.width, c.height, r);
  ctx.fill();
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2 + 2);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false }));
  const scale = 0.32;
  s.scale.set((c.width / c.height) * scale, scale, 1);
  s.renderOrder = 10;
  return s;
}

function at(obj, x, y, lift = 0) { obj.position.set(x, lift, y); return obj; }

function makeObject(o) {
  const g = new THREE.Group();
  switch (o.kind) {
    case 'table': {
      const top = box(0.9, 0.08, 0.9, '#b07a4a'); top.position.y = 0.5; g.add(top);
      const leg = box(0.18, 0.5, 0.18, '#7d5432'); leg.position.y = 0.25; g.add(leg);
      if (o.target) { const ring = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.6, 24), new THREE.MeshBasicMaterial({ color: '#f5a623', side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.02; g.add(ring); }
      break;
    }
    case 'counter': { const b = box(0.92, 0.75, 0.92, '#9aa5b1'); b.position.y = 0.375; g.add(b); const t = box(0.95, 0.05, 0.95, '#e8ecf0'); t.position.y = 0.77; g.add(t); break; }
    case 'sofa': { const b = box(0.95, 0.35, 0.7, '#5b7fbf'); b.position.y = 0.18; g.add(b); const back = box(0.95, 0.4, 0.18, '#4a6aa6'); back.position.set(0, 0.45, -0.28); g.add(back); break; }
    case 'plant': { const p = cyl(0.18, 0.14, 0.25, '#c0663a'); p.position.y = 0.12; g.add(p); const l = sphere(0.25, '#3f9b50'); l.position.y = 0.42; g.add(l); break; }
    case 'shelf': { const b = box(0.9, 1.0, 0.35, '#c79a6b'); b.position.set(0, 0.5, 0.3); g.add(b); break; }
    case 'tv': { const b = box(0.12, 0.55, 0.9, '#222831'); b.position.set(0.35, 0.6, 0); g.add(b); break; }
    case 'building': { const b = box(1.6, 1.8, 1.6, '#d8c9a8'); b.position.y = 0.9; g.add(b); const r = box(1.7, 0.1, 1.7, '#a08d6a'); r.position.y = 1.85; g.add(r); break; }
    case 'tree': { const t = cyl(0.07, 0.09, 0.4, '#7a5230'); t.position.y = 0.2; g.add(t); const c = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 10), mat('#2f8a46')); c.position.y = 0.75; g.add(c); break; }
    case 'signal': {
      const pole = cyl(0.04, 0.04, 1.2, '#555'); pole.position.y = 0.6; g.add(pole);
      const head = box(0.5, 0.2, 0.16, '#222'); head.position.y = 1.25; g.add(head);
      for (let i = -1; i <= 1; i++) { const l = sphere(0.06, '#444'); l.position.set(i * 0.15, 1.25, 0.09); g.add(l); }
      const s = labelSprite('신호등 고장', { bg: '#e74c3c', fg: '#fff', size: 40 }); s.position.y = 1.6; g.add(s);
      break;
    }
    default: break;
  }
  if (o.label) { const s = labelSprite(o.label, { bg: o.target ? '#f5a623' : '#ffffff', fg: o.target ? '#fff' : '#1d2733' }); s.position.y = 0.95; g.add(s); }
  return at(g, o.x, o.y);
}

function makePerson(kind) {
  const g = new THREE.Group();
  const colors = { kid: ['#ff8fb1', 0.55], customer: ['#4d7cc9', 0.8], police: ['#22356b', 0.85] };
  const [c, h] = colors[kind] || ['#888', 0.7];
  const body = cyl(0.16, 0.2, h, c); body.position.y = h / 2; g.add(body);
  const head = sphere(0.15, '#f2c7a5'); head.position.y = h + 0.13; g.add(head);
  if (kind === 'police') {
    const hat = cyl(0.17, 0.17, 0.08, '#152245'); hat.position.y = h + 0.27; g.add(hat);
    const vest = cyl(0.205, 0.205, 0.2, '#e8f53b'); vest.position.y = h * 0.62; g.add(vest);
  }
  if (kind === 'kid') { const bow = sphere(0.06, '#ffd23f'); bow.position.set(0.1, h + 0.25, 0); g.add(bow); }
  g.userData.height = h;
  return g;
}

function makeRobot(kind) {
  const g = new THREE.Group();
  const parts = {};
  let led = null; let food = null; let sensorZ = 0.3;
  if (kind === 'cleaner') {
    const body = cyl(0.38, 0.38, 0.14, '#d7dde4', 24); body.position.y = 0.1; g.add(body);
    const ring = cyl(0.39, 0.39, 0.03, '#4b5563', 24); ring.position.y = 0.17; g.add(ring);
    parts.dist = box(0.16, 0.06, 0.06, '#1f6feb'); parts.dist.position.set(0, 0.17, 0.37); g.add(parts.dist);
    parts.bumper = new THREE.Mesh(new THREE.TorusGeometry(0.39, 0.03, 6, 20, Math.PI), mat('#f59e0b')); parts.bumper.rotation.x = Math.PI / 2; parts.bumper.position.y = 0.1; g.add(parts.bumper);
    parts.dust = box(0.08, 0.03, 0.08, '#10b981'); parts.dust.position.set(0.18, 0.19, 0.1); g.add(parts.dust);
    parts.board = box(0.22, 0.03, 0.16, '#8b5cf6'); parts.board.position.set(0, 0.2, -0.08); g.add(parts.board);
    parts.wheel = new THREE.Group();
    for (const s of [-1, 1]) { const w = cyl(0.07, 0.07, 0.05, '#111'); w.rotation.z = Math.PI / 2; w.position.set(s * 0.34, 0.07, 0); parts.wheel.add(w); }
    g.add(parts.wheel);
    parts.brush = new THREE.Group();
    for (const s of [-1, 1]) { const b = cyl(0.09, 0.09, 0.02, '#ef4444', 8); b.position.set(s * 0.25, 0.03, 0.28); parts.brush.add(b); }
    g.add(parts.brush);
    sensorZ = 0.4;
  } else if (kind === 'server') {
    const base = cyl(0.3, 0.32, 0.2, '#e5e9ef'); base.position.y = 0.12; g.add(base);
    const col = cyl(0.1, 0.1, 0.45, '#cbd2db'); col.position.y = 0.45; g.add(col);
    const tray = cyl(0.3, 0.3, 0.04, '#f0f3f7'); tray.position.y = 0.68; g.add(tray);
    const head = box(0.34, 0.24, 0.06, '#1f2933'); head.position.set(0, 0.92, 0.0); g.add(head);
    const face = box(0.26, 0.15, 0.01, '#5ee0ff'); face.position.set(0, 0.92, 0.035); g.add(face);
    const pole = cyl(0.02, 0.02, 0.2, '#cbd2db'); pole.position.y = 0.78; g.add(pole);
    food = new THREE.Group();
    const plate = cyl(0.17, 0.15, 0.03, '#ffffff'); plate.position.y = 0.72; food.add(plate);
    const dish = sphere(0.1, '#f39c12'); dish.scale.y = 0.6; dish.position.y = 0.77; food.add(dish);
    g.add(food);
    const eye = box(0.14, 0.05, 0.04, '#1f6feb'); eye.position.set(0, 0.15, 0.31); g.add(eye);
    sensorZ = 0.33;
  } else if (kind === 'social') {
    const body = box(0.46, 0.3, 0.5, '#ffcf33'); body.position.y = 0.22; g.add(body);
    const top = box(0.4, 0.06, 0.44, '#f2b705'); top.position.y = 0.4; g.add(top);
    for (const s of [-1, 1]) {
      const w = cyl(0.11, 0.11, 0.06, '#222'); w.rotation.z = Math.PI / 2; w.position.set(s * 0.26, 0.11, 0); g.add(w);
      const eye = sphere(0.045, '#111'); eye.position.set(s * 0.1, 0.3, 0.26); g.add(eye);
    }
    const sensor = box(0.2, 0.08, 0.05, '#1f6feb'); sensor.position.set(0, 0.16, 0.26); g.add(sensor);
    const tail = cyl(0.02, 0.02, 0.16, '#999'); tail.rotation.x = -0.8; tail.position.set(0, 0.42, -0.3); g.add(tail);
    led = sphere(0.06, '#552222'); led.position.set(0, 0.48, -0.36); g.add(led);
    sensorZ = 0.3;
  } else if (kind === 'car') {
    const body = box(0.5, 0.2, 0.85, '#e5483f'); body.position.y = 0.18; g.add(body);
    const cabin = box(0.42, 0.18, 0.45, '#f2f4f7'); cabin.position.set(0, 0.36, -0.05); g.add(cabin);
    const cam = box(0.12, 0.07, 0.08, '#111'); cam.position.set(0, 0.48, 0.12); g.add(cam);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const w = cyl(0.09, 0.09, 0.06, '#111'); w.rotation.z = Math.PI / 2; w.position.set(sx * 0.26, 0.09, sz * 0.28); g.add(w); }
    sensorZ = 0.45;
  }
  return { group: g, parts, led, food, sensorZ };
}

export class Scene3D {
  constructor(container) {
    this.container = container;
    this.renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'default' });
    this.renderer.setPixelRatio(1);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(this.renderer.domElement);
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color('#eef3f8');
    this.camera = new THREE.PerspectiveCamera(42, 1, 0.1, 100);
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#b9c4d0', 1.6));
    const sun = new THREE.DirectionalLight('#ffffff', 1.4);
    sun.position.set(4, 10, 6);
    this.scene.add(sun);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enablePan = false;
    this.controls.maxPolarAngle = 1.35;
    this.controls.minDistance = 3;
    this.controls.maxDistance = 30;
    this.dirty = true;
    this.controls.addEventListener('change', () => { this.dirty = true; });
    this.root = new THREE.Group();
    this.scene.add(this.root);
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
  }

  resize() {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    this.renderer.setSize(w, h, false);
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fit();
    this.dirty = true;
  }

  fit() {
    if (!this.sceneDef) return;
    const { h, follow } = this.sceneDef;
    const w = follow ? follow : this.sceneDef.w;
    const cx = (w - 1) / 2, cz = (h - 1) / 2;
    const aspect = this.camera.aspect;
    const span = Math.max(w / Math.max(aspect, 0.6), h * 1.1);
    const dist = span * 1.35 + 3;
    this.camera.position.set(cx, dist * 0.78, cz + dist * 0.72);
    this.controls.target.set(cx, 0, cz + 0.3);
    this.controls.update();
  }

  clear() {
    this.root.traverse((o) => {
      if (o.geometry) o.geometry.dispose();
      if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    });
    this.root.clear();
  }

  build(mission) {
    this.clear();
    this.sceneDef = mission.scene;
    const { w, h, floor, road } = mission.scene;
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat(floor || '#eee'));
    fl.rotation.x = -Math.PI / 2;
    fl.position.set((w - 1) / 2, 0, (h - 1) / 2);
    this.root.add(fl);
    if (!road) {
      const pts = [];
      for (let x = 0; x <= w; x++) pts.push(new THREE.Vector3(x - 0.5, 0.005, -0.5), new THREE.Vector3(x - 0.5, 0.005, h - 0.5));
      for (let y = 0; y <= h; y++) pts.push(new THREE.Vector3(-0.5, 0.005, y - 0.5), new THREE.Vector3(w - 0.5, 0.005, y - 0.5));
      const grid = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: '#b8b0a0', transparent: true, opacity: 0.6 }));
      this.root.add(grid);
      // 낮은 벽
      const wallMat = mat('#c9d2dc');
      const walls = [[w, 0.3, 0.1, (w - 1) / 2, -0.55], [w, 0.3, 0.1, (w - 1) / 2, h - 0.45], [0.1, 0.3, h, -0.55, (h - 1) / 2], [0.1, 0.3, h, w - 0.45, (h - 1) / 2]];
      for (const [bw, bh, bd, x, z] of walls) { const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), wallMat); m.position.set(x, bh / 2, z); this.root.add(m); }
    } else {
      const roadMat = mat('#5b6470');
      const { x0, y0, x1, y1 } = road;
      const segs = [[x1 - x0 + 1, 1, (x0 + x1) / 2, y0], [x1 - x0 + 1, 1, (x0 + x1) / 2, y1], [1, y1 - y0 + 1, x0, (y0 + y1) / 2], [1, y1 - y0 + 1, x1, (y0 + y1) / 2]];
      for (const [sw, sd, x, z] of segs) { const m = new THREE.Mesh(new THREE.PlaneGeometry(sw, sd), roadMat); m.rotation.x = -Math.PI / 2; m.position.set(x, 0.01, z); this.root.add(m); }
      for (let i = 0; i < 4; i++) { const s = new THREE.Mesh(new THREE.PlaneGeometry(0.12, 0.8), new THREE.MeshBasicMaterial({ color: '#ffffff' })); s.rotation.x = -Math.PI / 2; s.position.set(6.6 + i * 0.25, 0.02, y1); this.root.add(s); }
    }
    for (const o of mission.scene.objects) this.root.add(makeObject(o));

    const rb = makeRobot(mission.robotKind);
    this.robot = rb;
    this.root.add(rb.group);
    this.npcMeshes = {};
    this.gestureSprite = null;

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 1), new THREE.MeshBasicMaterial({ color: '#1f6feb', transparent: true, opacity: 0.45 }));
    beam.visible = false;
    this.beam = beam;
    rb.group.add(beam);

    this.note = labelSprite('♪ 버저', { bg: '#c0569b', fg: '#fff', size: 40 });
    this.note.position.y = 1.0; this.note.visible = false;
    rb.group.add(this.note);

    if (mission.mode === 'parts') for (const p of Object.values(rb.parts)) p.visible = false;
    this.fit();
    this.dirty = true;
  }

  showPart(id) { const p = this.robot.parts[id]; if (p) { p.visible = true; this.dirty = true; } }

  ensureNpc(n) {
    if (this.npcMeshes[n.id]) return this.npcMeshes[n.id];
    const m = makePerson(n.kind);
    const tag = labelSprite(n.name, { size: 36 });
    tag.position.y = m.userData.height + 0.5;
    m.add(tag);
    this.root.add(m);
    this.npcMeshes[n.id] = m;
    return m;
  }

  setGesture(text) {
    const police = this.npcMeshes.police;
    if (!police) return;
    if (this.gestureSprite) { police.remove(this.gestureSprite); this.gestureSprite.material.map.dispose(); this.gestureSprite.material.dispose(); this.gestureSprite = null; }
    if (text) {
      this.gestureSprite = labelSprite(text, { bg: '#22356b', fg: '#fff', size: 44 });
      this.gestureSprite.position.y = 1.75;
      this.gestureSprite.scale.multiplyScalar(1.4);
      police.add(this.gestureSprite);
    }
    this.dirty = true;
  }

  sync(world) {
    const r = world.robot;
    const rb = this.robot;
    rb.group.position.set(r.x, 0, r.y);
    rb.group.rotation.y = r.ang;
    if (rb.led) rb.led.material.color.set(r.led ? '#ff3b3b' : '#552222');
    if (rb.led) rb.led.material.emissive?.set(r.led ? '#ff2020' : '#000000');
    if (rb.food) rb.food.visible = r.carried;
    this.note.visible = r.buzzUntil > world.t;
    // 거리 센서 빛줄기
    const readAt = world.sensorReadAt.IN1;
    if (readAt !== undefined && world.t - readAt < 0.35) {
      const len = Math.max(0.05, world.sensor('IN1') / 10 - 0.5);
      this.beam.scale.z = len;
      this.beam.position.set(0, 0.17, this.robot.sensorZ + len / 2);
      this.beam.visible = true;
    } else this.beam.visible = false;
    if (this.sceneDef.follow) {
      // 긴 복도는 로봇을 따라가며 보여 준다
      const half = (this.sceneDef.follow - 1) / 2;
      const tx = Math.max(half, Math.min(this.sceneDef.w - 1 - half, r.x + 2.5));
      const dx = tx - this.controls.target.x;
      if (Math.abs(dx) > 0.001) {
        this.controls.target.x += dx;
        this.camera.position.x += dx;
        this.controls.update();
      }
    }
    for (const n of world.npcs) {
      const m = this.ensureNpc(n);
      m.position.set(n.x, 0, n.y);
    }
    this.dirty = true;
  }

  render() {
    this.renderer.render(this.scene, this.camera);
    this.dirty = false;
  }
}
