uniform sampler2D artwork;
uniform float elapsed;
uniform vec2 gaze;
uniform float intensity;
varying vec2 texel;

const vec2 irisCenter = vec2(0.501, 0.505);
const vec2 irisRadii = vec2(0.072, 0.278);
const vec3 gold = vec3(1.0, 0.76, 0.38);

float hash(vec2 point) {
  vec3 cell = fract(vec3(point.xyx) * vec3(0.1031, 0.1137, 0.1379));
  cell += dot(cell, cell.yzx + 19.19);
  return fract((cell.x + cell.y) * cell.z);
}

float noise(vec2 point) {
  vec2 cell = floor(point);
  vec2 local = fract(point);
  vec2 weight = local * local * (3.0 - 2.0 * local);
  return mix(
    mix(hash(cell), hash(cell + vec2(1.0, 0.0)), weight.x),
    mix(hash(cell + vec2(0.0, 1.0)), hash(cell + vec2(1.0, 1.0)), weight.x),
    weight.y
  );
}

float irisMask(vec2 local) {
  return 1.0 - smoothstep(0.91, 1.02, length(local));
}

float pupilMask(vec2 local, float width) {
  float taper = 1.0 - pow(min(abs(local.y), 1.0), 2.0);
  return (1.0 - smoothstep(taper * width, taper * width + 0.022, abs(local.x)))
    * (1.0 - smoothstep(0.90, 1.0, abs(local.y)));
}

vec4 outerFire(vec2 uv, vec2 field, float flow) {
  vec2 local = uv - irisCenter;
  float side = local.x < 0.0 ? -1.0 : 1.0;
  float spread = smoothstep(0.025, 0.28, abs(local.x));
  float curl = noise(field * 1.85 + vec2(2.4, elapsed * 0.18));
  vec2 source = uv + vec2(
    side * (flow - 0.5) * 0.052,
    (flow * 0.65 + curl * 0.35 - 0.5) * 0.15
  ) * spread;

  // Pull neighboring fire into the source iris footprint before layering the moving iris.
  float removal = irisMask((source - irisCenter) / (irisRadii * 1.08));
  vec2 fillSource = source + vec2(side * 0.073, 0.0);
  vec4 flame = mix(texture2D(artwork, source), texture2D(artwork, fillSource), removal);
  float streak = smoothstep(0.48, 0.8, flow * 0.6 + curl * 0.4);
  flame.rgb *= 0.9 + 0.37 * flow + intensity * 0.22;
  flame.rgb += gold * flame.r * streak * (0.17 + intensity * 0.25);
  return flame;
}

vec4 movingIris(vec2 uv) {
  vec2 local = (uv - irisCenter - gaze) / irisRadii;
  vec2 source = irisCenter + local * irisRadii;
  vec3 original = texture2D(artwork, source).rgb;
  vec3 hotSides = 0.5 * (
    texture2D(artwork, source + vec2(0.012, 0.0)).rgb +
    texture2D(artwork, source - vec2(0.012, 0.0)).rgb
  );
  vec3 iris = mix(original, hotSides, pupilMask(local, 0.105));
  float aperture = mix(0.079, 0.027, intensity);
  iris = mix(iris * (1.0 + intensity * 0.19), vec3(0.042, 0.009, 0.003), pupilMask(local, aperture));

  // The gaze stays in a small ellipse, and the authored alpha clips the outer edge.
  return vec4(iris, irisMask(local) * texture2D(artwork, uv).a);
}

float embers(vec2 local) {
  float travel = abs(local.x);
  vec2 grid = vec2(travel * 20.0 - elapsed * 4.3, local.y * 7.0 - elapsed * 0.72);
  vec2 cell = floor(grid);
  float seed = hash(cell);
  vec2 spark = fract(grid) - vec2(0.5, 0.25 + 0.5 * seed);
  float point = 1.0 - smoothstep(0.015, 0.095, length(spark * vec2(0.48, 1.0)));
  float envelope = smoothstep(0.06, 0.14, travel) * (1.0 - smoothstep(0.34, 0.49, travel));
  envelope *= 1.0 - smoothstep(0.20, 0.43, abs(local.y));
  return point * step(0.58, seed) * envelope * (0.55 + 0.45 * sin(elapsed * 8.0 + seed * 23.0));
}

// Composite the layers in premultiplied form, then emit straight alpha to the canvas.
void over(inout vec4 base, vec4 layer) {
  base.rgb = layer.rgb * layer.a + base.rgb * (1.0 - layer.a);
  base.a = layer.a + base.a * (1.0 - layer.a);
}

void main() {
  vec2 local = texel - irisCenter;
  vec2 field = vec2(abs(local.x) * 14.0 - elapsed * (2.8 + intensity * 1.35),
                     local.y * 6.0 + (local.x < 0.0 ? -2.8 : 2.8));
  float flow = noise(field);
  float glow = exp(-dot(local / vec2(0.28, 0.48), local / vec2(0.28, 0.48)) * 2.7);
  float edge = smoothstep(0.0, 0.046, min(texel.x, 1.0 - texel.x))
    * smoothstep(0.0, 0.055, min(texel.y, 1.0 - texel.y));
  float halo = glow * edge * (0.20 + intensity * 0.18 + flow * 0.09);
  vec4 color = vec4(vec3(0.79, 0.24, 0.042) * halo, halo);
  over(color, outerFire(texel, field, flow));
  over(color, movingIris(texel));
  over(color, vec4(gold, embers(local) * edge * (0.38 + intensity * 0.62)));
  gl_FragColor = vec4(clamp(color.rgb / max(color.a, 0.0001), 0.0, 1.0), color.a);
}
