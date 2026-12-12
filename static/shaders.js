/**
 * Procedural GLSL Shaders for 3D Exoplanet Explorer (Three.js ShaderMaterial).
 * Generates surface terrain, magma oceans, gas-giant storm bands, clouds,
 * Rayleigh Fresnel atmospheres, planetary rings, and stellar plasma on the GPU.
 */

const NOISE_GLSL = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }

  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
      i.z + vec4(0.0, i1.z, i2.z, 1.0))
      + i.y + vec4(0.0, i1.y, i2.y, 1.0))
      + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x;
    p1 *= norm.y;
    p2 *= norm.z;
    p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }

  float fbm(vec3 p) {
    float val = 0.0;
    float amp = 0.52;
    float freq = 1.0;
    for (int i = 0; i < 5; i++) {
      val += amp * snoise(p * freq);
      freq *= 2.07;
      amp *= 0.49;
    }
    return val;
  }
`;

export const planetVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const planetFragmentShader = /* glsl */ `
  ${NOISE_GLSL}

  uniform int uMode;          // 0=terrestrial, 1=lava, 2=gas/ringed, 3=hycean
  uniform float uTime;
  uniform float uSeed;
  uniform float uTidallyLocked;
  uniform vec3 uLightDir;
  uniform vec3 uColorA;       // ocean / crust / bandA
  uniform vec3 uColorB;       // land / lava / bandB
  uniform vec3 uColorC;       // highland / core / storm
  uniform vec3 uColorIce;
  uniform vec3 uAtmoColor;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uLightDir);
    float ndotl = dot(N, L);
    float diffuse = smoothstep(-0.18, 0.85, ndotl);
    float fresnel = pow(1.0 - max(dot(N, V), 0.0), 3.4);

    vec3 samplePos = vLocalPos * 2.5 + vec3(uSeed * 3.1, uSeed * 1.7, uSeed * 2.3);
    vec3 albedo = uColorA;
    vec3 emissive = vec3(0.0);
    float specStrength = 0.0;

    if (uMode == 0) {
      // Terrestrial continents, oceans & polar ice caps
      float h = fbm(samplePos);
      float detail = fbm(samplePos * 3.2 + 4.1) * 0.25;
      float elev = h + detail;

      if (elev < 0.02) {
        float depth = smoothstep(-0.45, 0.02, elev);
        albedo = mix(uColorA * 0.45, uColorA * 1.25, depth);
        specStrength = 0.55;
      } else if (elev < 0.28) {
        float t = smoothstep(0.02, 0.28, elev);
        albedo = mix(uColorB, uColorC, t);
        specStrength = 0.06;
      } else {
        albedo = mix(uColorC, uColorIce * 0.88, smoothstep(0.28, 0.58, elev));
        specStrength = 0.1;
      }

      // Polar / anti-stellar ice
      float lat = abs(vLocalPos.y);
      float iceMask = smoothstep(0.72, 0.90, lat + h * 0.14);
      if (uTidallyLocked > 0.5) {
        // Eyeball world: frozen nightside
        float nightFreeze = smoothstep(0.05, -0.35, ndotl + h * 0.18);
        iceMask = max(iceMask, nightFreeze * 0.85);
      }
      albedo = mix(albedo, uColorIce, iceMask);
    } else if (uMode == 1) {
      // Molten Lava Super-Earth with glowing tectonic magma rivers
      float warp = fbm(samplePos * 1.8 + vec3(uTime * 0.04, 0.0, 0.0));
      float cracks = abs(snoise(samplePos * 3.4 + warp * 1.7));
      float lavaMask = 1.0 - smoothstep(0.02, 0.24, cracks);
      float daysideBoost = mix(0.35, 1.35, smoothstep(-0.2, 0.7, ndotl));
      albedo = uColorA * (0.65 + 0.35 * warp);
      vec3 magma = mix(uColorB, uColorC, pow(lavaMask, 1.8));
      emissive = magma * lavaMask * daysideBoost * (1.25 + 0.25 * sin(uTime * 2.2 + warp * 6.0));
    } else if (uMode == 2) {
      // Turbulent Gas Giant / Hot Jupiter / Super-Saturn zonal jet bands
      float turb = fbm(samplePos * 2.1 + vec3(uTime * 0.035, 0.0, uTime * 0.015));
      float latBand = sin(vLocalPos.y * 16.0 + turb * 4.5 + uSeed);
      float fineBand = sin(vLocalPos.y * 34.0 - turb * 3.0);
      float bandT = smoothstep(-0.85, 0.85, latBand * 0.7 + fineBand * 0.3);
      albedo = mix(uColorA, uColorB, bandT);

      // Great vortex storm oval
      float stormDist = length((vLocalPos - normalize(vec3(0.7, -0.22, 0.65))) * vec3(1.0, 1.8, 1.0));
      float stormMask = 1.0 - smoothstep(0.08, 0.34, stormDist + turb * 0.07);
      albedo = mix(albedo, uColorC, stormMask * 0.85);
      specStrength = 0.08;
    } else {
      // Hycean Deep Ocean & Swirling Vapor World
      float swirl = fbm(samplePos * 2.0 + vec3(uTime * 0.03, -uTime * 0.02, 0.0));
      float currents = snoise(samplePos * 4.2 + swirl * 2.1);
      albedo = mix(uColorA * 0.7, uColorA * 1.25, smoothstep(-0.5, 0.6, swirl));
      albedo = mix(albedo, uColorB, smoothstep(0.2, 0.85, currents) * 0.45);
      specStrength = 0.65;
    }

    // Specular highlight on oceans
    vec3 H = normalize(L + V);
    float spec = pow(max(dot(N, H), 0.0), 42.0) * specStrength * smoothstep(0.0, 0.3, ndotl);

    // Subtle starlit nightside bounce + Fresnel atmospheric scatter
    vec3 lit = albedo * (0.045 + 1.08 * diffuse) + vec3(spec) * 0.85;
    lit += uAtmoColor * fresnel * (0.22 + 0.75 * diffuse);
    lit += emissive;

    gl_FragColor = vec4(lit, 1.0);
  }
`;

export const cloudVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const cloudFragmentShader = /* glsl */ `
  ${NOISE_GLSL}

  uniform float uTime;
  uniform float uSeed;
  uniform float uOpacity;
  uniform vec3 uLightDir;
  uniform vec3 uCloudColor;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 L = normalize(uLightDir);
    float diffuse = smoothstep(-0.15, 0.8, dot(N, L));

    vec3 p = vLocalPos * 3.1 + vec3(uTime * 0.025, 0.0, uSeed * 2.0);
    float n = fbm(p + fbm(p * 1.6) * 0.55);
    float alpha = smoothstep(0.08, 0.58, n) * uOpacity;
    if (alpha < 0.02) discard;

    vec3 col = uCloudColor * (0.08 + 0.95 * diffuse);
    gl_FragColor = vec4(col, alpha);
  }
`;

export const atmoVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const atmoFragmentShader = /* glsl */ `
  uniform vec3 uColor;
  uniform vec3 uLightDir;
  uniform float uIntensity;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    vec3 L = normalize(uLightDir);

    // BackSide atmosphere glow peaks near the outer rim
    float rim = pow(clamp(1.0 + dot(N, V), 0.0, 1.0), 3.0);
    float sunFacing = smoothstep(-0.35, 0.65, dot(-N, L));
    float alpha = rim * (0.25 + 0.75 * sunFacing) * uIntensity;
    gl_FragColor = vec4(uColor * 1.25, alpha);
  }
`;

export const ringVertexShader = /* glsl */ `
  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const ringFragmentShader = /* glsl */ `
  uniform vec3 uInnerColor;
  uniform vec3 uOuterColor;
  uniform vec3 uLightDir;
  uniform vec3 uPlanetCenter;
  uniform float uPlanetRadius;

  varying vec2 vUv;
  varying vec3 vWorldPos;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float r = length(centered);
    if (r < 0.38 || r > 1.0) discard;

    float normR = (r - 0.38) / 0.62;
    // Multi-band density & Cassini-style exomoon gaps
    float fine = 0.5 + 0.5 * sin(normR * 120.0);
    float med = 0.5 + 0.5 * sin(normR * 28.0 + 1.4);
    float gap1 = smoothstep(0.015, 0.04, abs(normR - 0.36));
    float gap2 = smoothstep(0.01, 0.032, abs(normR - 0.68));
    float gap3 = smoothstep(0.008, 0.025, abs(normR - 0.84));
    float edgeFade = smoothstep(0.0, 0.06, normR) * (1.0 - smoothstep(0.9, 1.0, normR));

    float density = (0.35 + 0.45 * med + 0.2 * fine) * gap1 * gap2 * gap3 * edgeFade;
    if (density < 0.04) discard;

    // Simple planetary shadow cast onto the ring plane
    vec3 toCenter = vWorldPos - uPlanetCenter;
    vec3 L = normalize(uLightDir);
    float proj = dot(toCenter, L);
    float perpDist = length(toCenter - L * proj);
    float shadow = (proj < 0.0 && perpDist < uPlanetRadius * 0.98) ? 0.16 : 1.0;

    vec3 col = mix(uInnerColor, uOuterColor, normR) * shadow * 1.15;
    gl_FragColor = vec4(col, density * 0.85);
  }
`;

export const starVertexShader = /* glsl */ `
  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vLocalPos = normalize(position);
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    vWorldPos = worldPos.xyz;
    vNormalWorld = normalize(mat3(modelMatrix) * normal);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

export const starFragmentShader = /* glsl */ `
  ${NOISE_GLSL}

  uniform float uTime;
  uniform vec3 uStarColor;

  varying vec3 vNormalWorld;
  varying vec3 vWorldPos;
  varying vec3 vLocalPos;

  void main() {
    vec3 N = normalize(vNormalWorld);
    vec3 V = normalize(cameraPosition - vWorldPos);
    float rim = 1.0 - max(dot(N, V), 0.0);

    float plasma = fbm(vLocalPos * 4.5 + vec3(uTime * 0.12, uTime * 0.08, -uTime * 0.1));
    float hotSpots = smoothstep(0.15, 0.65, plasma);
    vec3 coreColor = mix(uStarColor * 0.85, vec3(1.0, 0.97, 0.9), hotSpots * 0.72);
    vec3 col = coreColor + uStarColor * pow(rim, 2.2) * 0.9;
    gl_FragColor = vec4(col * 1.35, 1.0);
  }
`;
