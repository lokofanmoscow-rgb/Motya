import * as T from 'three';
import { cat, uniforms } from './model.js';
import { addStudio, light } from './studio.js';

const $ = (id) => document.getElementById(id);
const canvas = $('scene');
const pressed = (id, state) => $(id).setAttribute('aria-pressed', String(state));
const clamp = T.MathUtils.clamp;
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
let renderer;
try {
  renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
} catch (error) {
  $('loading').textContent = 'Для просмотра Моти нужен браузер с WebGL 2. Обновите Safari или Chrome.';
  throw error;
}
const scene = new T.Scene();
async function start() {
  const model = await cat(matchMedia('(pointer:coarse)').matches || innerWidth < 640);
  scene.add(model);
  const aspect = addStudio(scene, model);
  const camera = new T.OrthographicCamera(-1, 1, 1, -1, 0.1, 60);
  const target = new T.Vector3();
  const home = { angle: 0.515, tilt: 0.121, zoom: 1, pan: 0 };
  const goal = { ...home },
    view = { ...home };
  let auto = false,
    portrait = false,
    sound = true,
    lamp = 0,
    petStart = -1e5;
  let dirty = true,
    toastTimer,
    prev = 0;
  function message(text) {
    $('toast').textContent = text;
    $('toast').className = 'show';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => ($('toast').className = ''), 1700);
  }
  function resize() {
    aspect.value = innerWidth / innerHeight;
    const scale = Math.min(
      Math.max(1.45, devicePixelRatio),
      2,
      Math.sqrt(2600000 / (innerWidth * innerHeight)),
    );
    renderer.setPixelRatio(scale);
    renderer.setSize(innerWidth, innerHeight);
    dirty = true;
  }
  function draw() {
    const { angle, tilt, zoom, pan } = view;
    const ratio = aspect.value;
    const narrow = ratio < 0.81;
    const h0 = Math.max(3.96 / ratio, innerHeight < 530 ? 5.85 : 5.8);
    const height = h0 / zoom;
    document.body.classList.toggle('close', zoom > 1.3);
    const width = height * ratio;
    const close = clamp((zoom - 1) / 1.34, 0, 1);
    // Move the orbit centre from the torso to the face during magnification.
    target.set(0.14 - 0.035 * close, 2.1 + 1.226 * close + pan, 0.03 + 0.473 * close);
    const shift = (narrow ? 0.432 : 0.108) * (1 - close) * Math.cos(angle - 0.59) - 0.134 * close;
    target.x += shift * Math.cos(angle);
    target.z -= shift * Math.sin(angle);
    camera.position.setFromSphericalCoords(14, Math.PI / 2 - tilt, angle).add(target);
    camera.lookAt(target);
    const offset = height * (narrow ? 0.034 : innerHeight < 530 ? 0.065 : 0.061) * (1 - 0.52 * close);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2 - offset;
    camera.bottom = -height / 2 - offset;
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);
    dirty = false;
  }
  const pointers = new Map();
  function frame(now) {
    const dt = Math.min(0.09, (now - prev) * 0.001);
    prev = now;
    if (auto) goal.angle += dt * 0.32;
    const ease = reduced || pointers.size ? 1 : 1 - Math.exp(-dt * 12);
    for (const key in view) {
      const diff = goal[key] - view[key];
      if (diff !== 0) {
        view[key] = Math.abs(diff) < 0.0003 ? goal[key] : view[key] + diff * ease;
        dirty = true;
      }
    }
    const elapsed = (now - petStart) * 0.001;
    const happy = clamp(Math.min(elapsed * 3, (3.4 - elapsed) * 1.6), 0, 1);
    const blink = reduced ? 0 : Math.max(0, 1 - Math.abs((now % 6510) - 5300) / 154);
    const lids = Math.max(blink, happy * (0.937 + 0.063 * Math.sin(elapsed * 5)));
    if (uniforms.blink.value !== lids) dirty = true;
    uniforms.blink.value = lids;
    uniforms.happy.value = happy;
    // No continuous full-rate rendering while the cat is at rest.
    if (!reduced && now * 0.001 - uniforms.time.value > 0.12) {
      uniforms.time.value = now * 0.001;
      dirty = true;
    }
    if (dirty) draw();
    requestAnimationFrame(frame);
  }

  function spin(enabled) {
    auto = enabled;
    pressed('rotate', auto);
  }
  function focus(enabled) {
    portrait = enabled;
    pressed('portrait', enabled);
  }
  function reset() {
    spin(false);
    focus(false);
    goal.angle = home.angle + Math.round((view.angle - home.angle) / (2 * Math.PI)) * 2 * Math.PI;
    goal.pan = 0;
    goal.tilt = home.tilt;
    goal.zoom = 1;
  }
  function togglePortrait() {
    if (portrait) return reset();
    reset();
    goal.angle -= 0.105;
    goal.tilt = 0.047;
    goal.zoom = aspect.value < 0.81 ? 2.16 : 2.35;
    focus(true);
  }
  function zoom(factor) {
    focus(false);
    goal.zoom = clamp(goal.zoom * factor, 0.74, 4.2);
    if (goal.zoom <= 1) goal.pan = 0;
  }
  function orbit(dx, dy) {
    goal.angle -= (dx * 5) / Math.min(innerWidth, innerHeight);
    goal.tilt = clamp(goal.tilt + (dy * 3) / innerHeight, 0.055, 1.34);
  }
  $('rotate').onclick = () => spin(!auto);
  $('portrait').onclick = togglePortrait;
  $('more').onclick = () => zoom(1.24);
  $('less').onclick = () => zoom(1 / 1.24);
  $('reset').onclick = reset;
  $('light').onclick = () => {
    lamp = (lamp + 1) % 3;
    message(light(lamp) + ' свет');
    dirty = true;
  };
  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      zoom(Math.exp(-clamp(e.deltaY, -150, 150) * 0.0024));
    },
    { passive: false },
  );
  canvas.onkeydown = (e) => {
    const keys = {
      ArrowLeft: () => orbit(35, 0),
      ArrowRight: () => orbit(-35, 0),
      ArrowDown: () => orbit(0, -35),
      ArrowUp: () => orbit(0, 35),
      '+': () => zoom(1.2),
      '-': () => zoom(1 / 1.2),
      0: reset,
    };
    if (Object.hasOwn(keys, e.key)) {
      e.preventDefault();
      spin(false);
      keys[e.key]();
    }
  };
  function pinch() {
    const [a, b] = pointers.values();
    return { distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)), center: (a.y + b.y) * 0.5 };
  }
  canvas.onpointerdown = (e) => {
    spin(false);
    canvas.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
  };
  canvas.onpointermove = (e) => {
    const point = pointers.get(e.pointerId);
    if (!point) return;
    const before = pointers.size === 2 ? pinch() : null;
    const dx = e.clientX - point.x,
      dy = e.clientY - point.y;
    point.x = e.clientX;
    point.y = e.clientY;
    if (pointers.size === 1) orbit(dx, dy);
    if (before) {
      const after = pinch();
      zoom(after.distance / before.distance);
      if (goal.zoom > 1)
        goal.pan = clamp(
          goal.pan + ((after.center - before.center) * (camera.top - camera.bottom)) / innerHeight,
          -3,
          0.55,
        );
    }
  };
  canvas.onlostpointercapture =
    canvas.onpointercancel =
    canvas.onpointerup =
      (e) => pointers.delete(e.pointerId);
  canvas.ondblclick = togglePortrait;

  let audio, source;
  function purr() {
    source?.stop();
    if (!sound || !window.AudioContext) return;
    audio ??= new AudioContext();
    audio.resume();
    const buffer = audio.createBuffer(1, audio.sampleRate * 3.4, audio.sampleRate);
    const samples = buffer.getChannelData(0);
    let phase = 0,
      noise = 0;
    for (let i = 0; i < samples.length; i++) {
      const t = i / audio.sampleRate,
        breath = Math.sin(4.64 * t);
      phase += (2 * Math.PI * (24.5 + breath * 1.52 + Math.sin(17 * t) * 0.26)) / audio.sampleRate;
      noise = noise * 0.93 + 0.07 * (Math.random() - 0.5);
      const pulse = 0.5 + 0.5 * Math.cos(phase);
      const hum = Math.sin(phase * 4) * 0.19 + Math.sin(phase * 5) * 0.136 + Math.sin(phase * 7) * 0.053;
      samples[i] =
        (hum + noise * 0.96) *
        (0.22 + 0.78 * pulse) *
        (0.3 + 0.7 * Math.abs(breath)) *
        clamp(Math.min(t * 5, (3.4 - t) * 2), 0, 1);
    }
    source = audio.createBufferSource();
    source.buffer = buffer;
    source.connect(audio.destination);
    source.start();
  }
  $('audio').onclick = () => {
    sound = !sound;
    pressed('audio', sound);
    if (!sound) source?.stop();
    message(sound ? 'Мурлыканье включено' : 'Без звука');
  };
  $('pet').onclick = () => {
    petStart = performance.now();
    message('Мур-р-р ♥');
    purr();
  };
  $('photo').onclick = () => {
    draw();
    const link = document.createElement('a');
    link.href = canvas.toDataURL('image/jpeg', 0.965);
    link.download = 'Мотя.jpg';
    link.click();
    message('Фото готово');
  };
  const fullscreen = () =>
    Boolean(document.fullscreenElement || document.body.classList.contains('clean'));
  function fullState() {
    pressed('full', fullscreen());
    $('full').title = fullscreen() ? 'Вернуться' : 'На весь экран';
    $('full').setAttribute('aria-label', $('full').title);
  }
  $('full').onclick = async () => {
    if (document.fullscreenElement) await document.exitFullscreen();
    else if (document.fullscreenEnabled) await document.documentElement.requestFullscreen();
    else document.body.classList.toggle('clean');
    fullState();
  };
  document.addEventListener('fullscreenchange', fullState);
  window.addEventListener('resize', resize);
  canvas.addEventListener('webglcontextrestored', resize);
  resize();

  $('loading').hidden = true;
  requestAnimationFrame(frame);
}
start().catch((error) => {
  console.error(error);
  $('loading').textContent = 'Не удалось загрузить Мотю. Проверьте соединение и обновите страницу.';
});
