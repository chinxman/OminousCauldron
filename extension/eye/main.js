import {
  Mesh, NoBlending, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
  Texture, Vector2, WebGLRenderer,
} from 'three';
import fragmentShader from './fire.glsl';

const eye = document.querySelector('.eye');
const artwork = eye.querySelector('img');
const canvas = eye.querySelector('canvas');
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const target = new Vector2();
let effect;
let pending;
let frame = 0;
let lastFrame;
let proximity = 0;
let contextLost = false;
let closed = false;

async function createEffect() {
  await artwork.decode();
  if (motion.matches || closed) return null;

  const context = canvas.getContext('webgl2', {
    alpha: true, premultipliedAlpha: false, antialias: false,
    depth: false, stencil: false, powerPreference: 'low-power',
    failIfMajorPerformanceCaveat: true,
  });
  if (!context) return null;

  // The header is small. A capped texture and drawing buffer keep the animation cheap.
  const bitmap = await createImageBitmap(artwork, {
    imageOrientation: 'flipY',
    resizeWidth: 1024,
    resizeHeight: 341,
    resizeQuality: 'high',
  });
  if (motion.matches || closed) {
    bitmap.close();
    return null;
  }
  let renderer;
  try {
    renderer = new WebGLRenderer({ canvas, context, alpha: true, premultipliedAlpha: false });
  } catch {
    bitmap.close();
    return null;
  }
  const texture = new Texture(bitmap);
  texture.flipY = false;
  texture.needsUpdate = true;
  const uniforms = {
    artwork: { value: texture },
    elapsed: { value: 0 },
    gaze: { value: new Vector2() },
    intensity: { value: 0 },
  };
  const material = new ShaderMaterial({
    uniforms,
    vertexShader: `
      varying vec2 texel;
      void main() {
        texel = uv;
        gl_Position = vec4(position.xy, 0.0, 1.0);
      }
    `,
    fragmentShader,
    blending: NoBlending,
    depthTest: false,
    depthWrite: false,
  });
  const scene = new Scene();
  const camera = new OrthographicCamera(-1, 1, 1, -1, 0, 2);
  const geometry = new PlaneGeometry(2, 2);
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  scene.add(mesh);
  const resize = new ResizeObserver(resizeCanvas);
  resize.observe(eye);
  return { renderer, scene, camera, geometry, material, texture, bitmap, uniforms, resize };
}

function resizeCanvas() {
  if (!effect || document.hidden || contextLost) return;
  const { width, height } = eye.getBoundingClientRect();
  effect.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  effect.renderer.setSize(Math.max(1, width), Math.max(1, height), false);
}

function render(time) {
  const dt = lastFrame === undefined ? 0 : Math.max(0, Math.min((time - lastFrame) / 1000, 0.05));
  lastFrame = time;
  const { renderer, scene, camera, uniforms } = effect;
  uniforms.elapsed.value += dt;
  uniforms.gaze.value.lerp(target, 1 - Math.exp(-dt * 8));
  uniforms.intensity.value += (proximity - uniforms.intensity.value) * (1 - Math.exp(-dt * 5));
  renderer.render(scene, camera);
  frame = requestAnimationFrame(render);
}

async function update() {
  cancelAnimationFrame(frame);
  lastFrame = undefined;
  if (motion.matches || contextLost || closed) {
    delete eye.dataset.renderer;
    return;
  }
  if (document.hidden) return;
  if (!effect) {
    if (pending) return;
    pending = createEffect();
    try { effect = await pending; }
    catch { effect = null; }
    finally { pending = undefined; }
  }
  if (!effect || closed || document.hidden || motion.matches || contextLost) return;
  resizeCanvas();
  render(performance.now());
  eye.dataset.renderer = 'webgl';
}

function resetPointer() {
  target.set(0, 0);
  proximity = 0;
}

// Listen across the popup, including outside the canvas.
window.addEventListener('pointermove', event => {
  const bounds = eye.getBoundingClientRect();
  const x = event.clientX - bounds.left - bounds.width / 2;
  const y = bounds.top + bounds.height / 2 - event.clientY;
  const distance = Math.hypot(x, y);
  const limit = Math.max(80, distance);
  target.set(0.058 * x / limit, 0.082 * y / limit);
  proximity = Math.max(0, 1 - distance / (bounds.width * 0.72));
}, { passive: true });
document.documentElement.addEventListener('pointerleave', resetPointer);
window.addEventListener('blur', resetPointer);
motion.addEventListener('change', update);
document.addEventListener('visibilitychange', update);
canvas.addEventListener('webglcontextlost', () => {
  contextLost = true;
  update();
});
canvas.addEventListener('webglcontextrestored', () => {
  contextLost = false;
  update();
});
window.addEventListener('pagehide', event => {
  if (event.persisted) return;
  closed = true;
  cancelAnimationFrame(frame);
  if (!effect) return;
  effect.resize.disconnect();
  effect.geometry.dispose();
  effect.material.dispose();
  effect.texture.dispose();
  effect.renderer.dispose();
  effect.bitmap.close();
});

update();
