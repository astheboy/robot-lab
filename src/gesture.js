// 카메라 손동작 인식 (MediaPipe Gesture Recognizer). 모델과 wasm은 같은 사이트에서 받아온다.
const MAP = { Thumb_Up: 'THUMB', Closed_Fist: 'FIST', Open_Palm: 'PALM' };

export class GestureCam {
  constructor(videoEl, onResult) {
    this.video = videoEl;
    this.onResult = onResult; // (shape, score, rawName)
    this.recognizer = null;
    this.stream = null;
    this.running = false;
    this.lastAt = 0;
  }

  async start(onStatus) {
    if (this.running) return;
    onStatus('카메라를 켜는 중…');
    this.stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: 320, height: 240 }, audio: false });
    this.video.srcObject = this.stream;
    await this.video.play();
    if (!this.recognizer) {
      onStatus('인공지능 모델을 불러오는 중… (처음 한 번은 조금 걸려요)');
      const { FilesetResolver, GestureRecognizer } = await import('@mediapipe/tasks-vision');
      const base = new URL('./', document.baseURI).href;
      const files = await FilesetResolver.forVisionTasks(base + 'mediapipe/wasm');
      const opts = (delegate) => ({
        baseOptions: { modelAssetPath: base + 'models/gesture_recognizer.task', delegate },
        runningMode: 'VIDEO',
        numHands: 1,
      });
      try {
        this.recognizer = await GestureRecognizer.createFromOptions(files, opts('GPU'));
      } catch {
        this.recognizer = await GestureRecognizer.createFromOptions(files, opts('CPU'));
      }
    }
    this.running = true;
    onStatus('');
    this.loop();
  }

  loop() {
    if (!this.running) return;
    const now = performance.now();
    // 저사양 태블릿을 위해 초당 약 8번만 인식
    if (now - this.lastAt > 120 && this.video.readyState >= 2) {
      this.lastAt = now;
      try {
        const res = this.recognizer.recognizeForVideo(this.video, now);
        const g = res.gestures && res.gestures[0] && res.gestures[0][0];
        if (g) this.onResult(MAP[g.categoryName] || 'NONE', g.score, g.categoryName);
        else this.onResult('NONE', 0, '');
      } catch { /* 한 프레임 실패는 무시 */ }
    }
    requestAnimationFrame(() => this.loop());
  }

  stop() {
    this.running = false;
    if (this.stream) for (const t of this.stream.getTracks()) t.stop();
    this.stream = null;
    this.video.srcObject = null;
  }
}
