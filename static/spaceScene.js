/**
 * Three.js 3D Space Observatory Scene for EXO-ATLAS.
 * Manages starfields, nebula clouds, procedural exoplanet shaders,
 * planetary rings, orbiting exomoons, and Orbit vs Star-System camera views.
 */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import {
  atmoFragmentShader,
  atmoVertexShader,
  cloudFragmentShader,
  cloudVertexShader,
  planetFragmentShader,
  planetVertexShader,
  ringFragmentShader,
  ringVertexShader,
  starFragmentShader,
  starVertexShader,
} from "./shaders.js";

function createGlowTexture(innerRgba, midRgba) {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext("2d");
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 128);
  grad.addColorStop(0.0, innerRgba);
  grad.addColorStop(0.3, midRgba);
  grad.addColorStop(1.0, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.needsUpdate = true;
  return tex;
}

function hashSeed(str) {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h * 31 + str.charCodeAt(i)) % 997;
  }
  return (h / 997) * 10.0 + 1.0;
}

export class SpaceScene {
  constructor(canvas) {
    this.canvas = canvas;
    this.viewMode = "orbit"; // "orbit" | "system"
    this.autoRotate = true;
    this.orbitAngle = 0.6;
    this.orbitRadius = 9.0;
    this.orbitSpeed = 0.45;
    this.targetScale = 1.0;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      46,
      window.innerWidth / window.innerHeight,
      0.1,
      400
    );
    this.camera.position.set(0.5, 1.4, 7.6);

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    this.controls = new OrbitControls(this.camera, this.canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.06;
    this.controls.minDistance = 3.2;
    this.controls.maxDistance = 42.0;

    this.clock = new THREE.Clock();
    this.desiredCamPos = null;
    this.desiredTarget = new THREE.Vector3(0, 0, 0);

    this._buildStarfield();
    this._buildNebulaClouds();
    this._buildHostStar();
    this._buildPlanetRig();
    this._buildSystemGuides();

    window.addEventListener("resize", () => this.resize());
    this._animate();
  }

  _buildStarfield() {
    const count = 3600;
    const positions = new Float32Array(count * 3);
    const colors = new Float32Array(count * 3);
    const spectral = [
      new THREE.Color("#cbd5e1"),
      new THREE.Color("#93c5fd"),
      new THREE.Color("#fde68a"),
      new THREE.Color("#fca5a5"),
      new THREE.Color("#e0f2fe"),
    ];

    for (let i = 0; i < count; i++) {
      const r = 60 + Math.random() * 140;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = r * Math.cos(phi);

      const c = spectral[Math.floor(Math.random() * spectral.length)];
      const bright = 0.55 + Math.random() * 0.45;
      colors[i * 3] = c.r * bright;
      colors[i * 3 + 1] = c.g * bright;
      colors[i * 3 + 2] = c.b * bright;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    const mat = new THREE.PointsMaterial({
      size: 0.42,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      sizeAttenuation: true,
    });
    this.starfield = new THREE.Points(geo, mat);
    this.scene.add(this.starfield);
  }

  _buildNebulaClouds() {
    this.nebulaGroup = new THREE.Group();
    const specs = [
      { pos: [-28, 12, -55], scale: 48, inner: "rgba(56, 189, 248, 0.16)", mid: "rgba(168, 85, 247, 0.06)" },
      { pos: [34, -14, -62], scale: 54, inner: "rgba(168, 85, 247, 0.15)", mid: "rgba(45, 212, 191, 0.05)" },
      { pos: [6, 22, -70], scale: 62, inner: "rgba(251, 113, 133, 0.10)", mid: "rgba(56, 189, 248, 0.04)" },
    ];
    specs.forEach((s) => {
      const mat = new THREE.SpriteMaterial({
        map: createGlowTexture(s.inner, s.mid),
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(...s.pos);
      sprite.scale.set(s.scale, s.scale, 1);
      this.nebulaGroup.add(sprite);
    });
    this.scene.add(this.nebulaGroup);
  }

  _buildHostStar() {
    this.starGroup = new THREE.Group();
    this.starUniforms = {
      uTime: { value: 0 },
      uStarColor: { value: new THREE.Color("#ff5740") },
    };
    const starGeo = new THREE.SphereGeometry(1.45, 48, 48);
    const starMat = new THREE.ShaderMaterial({
      vertexShader: starVertexShader,
      fragmentShader: starFragmentShader,
      uniforms: this.starUniforms,
    });
    this.starMesh = new THREE.Mesh(starGeo, starMat);
    this.starGroup.add(this.starMesh);

    const coronaMat = new THREE.SpriteMaterial({
      map: createGlowTexture("rgba(255, 255, 255, 0.95)", "rgba(255, 130, 80, 0.45)"),
      color: new THREE.Color("#ff5740"),
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.coronaSprite = new THREE.Sprite(coronaMat);
    this.coronaSprite.scale.set(9.0, 9.0, 1);
    this.starGroup.add(this.coronaSprite);

    this.starGroup.position.set(-16, 5.5, -20);
    this.scene.add(this.starGroup);
  }

  _buildPlanetRig() {
    this.planetRig = new THREE.Group();
    this.planetRig.rotation.z = 0.2;

    this.planetUniforms = {
      uMode: { value: 0 },
      uTime: { value: 0 },
      uSeed: { value: 2.5 },
      uTidallyLocked: { value: 0.0 },
      uLightDir: { value: new THREE.Vector3(-0.7, 0.25, -0.65).normalize() },
      uColorA: { value: new THREE.Color("#0a2e5c") },
      uColorB: { value: new THREE.Color("#2f6b4f") },
      uColorC: { value: new THREE.Color("#8c6d53") },
      uColorIce: { value: new THREE.Color("#dbeafe") },
      uAtmoColor: { value: new THREE.Color("#38bdf8") },
    };

    const sphereGeo = new THREE.SphereGeometry(1.75, 72, 72);
    const planetMat = new THREE.ShaderMaterial({
      vertexShader: planetVertexShader,
      fragmentShader: planetFragmentShader,
      uniforms: this.planetUniforms,
    });
    this.planetMesh = new THREE.Mesh(sphereGeo, planetMat);
    this.planetRig.add(this.planetMesh);

    // Drifting Cloud Sphere
    this.cloudUniforms = {
      uTime: { value: 0 },
      uSeed: { value: 2.5 },
      uOpacity: { value: 0.72 },
      uLightDir: { value: this.planetUniforms.uLightDir.value.clone() },
      uCloudColor: { value: new THREE.Color("#f8fafc") },
    };
    const cloudGeo = new THREE.SphereGeometry(1.785, 64, 64);
    const cloudMat = new THREE.ShaderMaterial({
      vertexShader: cloudVertexShader,
      fragmentShader: cloudFragmentShader,
      uniforms: this.cloudUniforms,
      transparent: true,
      depthWrite: false,
    });
    this.cloudMesh = new THREE.Mesh(cloudGeo, cloudMat);
    this.planetRig.add(this.cloudMesh);

    // Fresnel Atmosphere Halo
    this.atmoUniforms = {
      uColor: { value: new THREE.Color("#38bdf8") },
      uLightDir: { value: this.planetUniforms.uLightDir.value.clone() },
      uIntensity: { value: 1.0 },
    };
    const atmoGeo = new THREE.SphereGeometry(1.94, 56, 56);
    const atmoMat = new THREE.ShaderMaterial({
      vertexShader: atmoVertexShader,
      fragmentShader: atmoFragmentShader,
      uniforms: this.atmoUniforms,
      side: THREE.BackSide,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    this.atmoMesh = new THREE.Mesh(atmoGeo, atmoMat);
    this.planetRig.add(this.atmoMesh);

    // Planetary Ring Disk
    this.ringUniforms = {
      uInnerColor: { value: new THREE.Color("#fde68a") },
      uOuterColor: { value: new THREE.Color("#93c5fd") },
      uLightDir: { value: this.planetUniforms.uLightDir.value.clone() },
      uPlanetCenter: { value: new THREE.Vector3(0, 0, 0) },
      uPlanetRadius: { value: 1.75 },
    };
    const ringGeo = new THREE.PlaneGeometry(9.2, 9.2, 1, 1);
    const ringMat = new THREE.ShaderMaterial({
      vertexShader: ringVertexShader,
      fragmentShader: ringFragmentShader,
      uniforms: this.ringUniforms,
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, ringMat);
    this.ringMesh.rotation.x = Math.PI * 0.44;
    this.ringMesh.visible = false;
    this.planetRig.add(this.ringMesh);

    // Orbiting Exomoons
    this.moonGroup = new THREE.Group();
    this.moons = [];
    const moonGeo = new THREE.SphereGeometry(0.16, 24, 24);
    for (let i = 0; i < 2; i++) {
      const moonMat = new THREE.MeshStandardMaterial({
        color: i === 0 ? "#cbd5e1" : "#a8a29e",
        roughness: 0.9,
      });
      const m = new THREE.Mesh(moonGeo, moonMat);
      m.visible = false;
      this.moonGroup.add(m);
      this.moons.push({ mesh: m, dist: 3.1 + i * 1.15, speed: 0.7 - i * 0.25, angle: i * 2.1 });
    }
    this.planetRig.add(this.moonGroup);

    // Light for exomoons
    this.dirLight = new THREE.DirectionalLight(0xffffff, 2.2);
    this.dirLight.position.set(-16, 5.5, -20);
    this.scene.add(this.dirLight);
    this.scene.add(new THREE.AmbientLight(0x334155, 0.55));

    this.scene.add(this.planetRig);
  }

  _buildSystemGuides() {
    this.systemGuides = new THREE.Group();
    this.systemGuides.visible = false;

    // Habitable Zone Green Band
    const hzGeo = new THREE.RingGeometry(6.2, 9.6, 96);
    const hzMat = new THREE.MeshBasicMaterial({
      color: 0x2dd4bf,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.14,
      depthWrite: false,
    });
    this.hzBand = new THREE.Mesh(hzGeo, hzMat);
    this.hzBand.rotation.x = -Math.PI / 2;
    this.systemGuides.add(this.hzBand);

    // Planet Orbit Ring
    const pts = [];
    for (let i = 0; i <= 128; i++) {
      const a = (i / 128) * Math.PI * 2;
      pts.push(new THREE.Vector3(Math.cos(a), 0, Math.sin(a)));
    }
    const orbitGeo = new THREE.BufferGeometry().setFromPoints(pts);
    const orbitMat = new THREE.LineBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.55,
    });
    this.orbitLine = new THREE.Line(orbitGeo, orbitMat);
    this.orbitLine.scale.set(this.orbitRadius, 1, this.orbitRadius);
    this.systemGuides.add(this.orbitLine);

    this.scene.add(this.systemGuides);
  }

  setViewMode(mode) {
    this.viewMode = mode;
    const isSystem = mode === "system";
    this.systemGuides.visible = isSystem;

    if (isSystem) {
      this.starGroup.position.set(0, 0, 0);
      this.starGroup.scale.setScalar(1.35);
      this.desiredCamPos = new THREE.Vector3(0, 12.5, 22.5);
      this.desiredTarget.set(0, 0, 0);
    } else {
      this.starGroup.position.set(-16, 5.5, -20);
      this.starGroup.scale.setScalar(1.0);
      this.planetRig.position.set(0, 0, 0);
      this.desiredCamPos = new THREE.Vector3(0.5, 1.4, 7.6);
      this.desiredTarget.set(0, 0, 0);
    }
  }

  setAutoRotate(enabled) {
    this.autoRotate = enabled;
  }

  applyPlanet(planet) {
    const modeMap = {
      terrestrial: 0,
      lava: 1,
      hot_jupiter: 2,
      ringed: 2,
      hycean: 3,
    };
    const mode = modeMap[planet.category] ?? 0;
    const colors = planet.shader_colors || {};

    this.planetUniforms.uMode.value = mode;
    this.planetUniforms.uSeed.value = hashSeed(planet.id || planet.name);
    this.planetUniforms.uTidallyLocked.value = planet.tidally_locked ? 1.0 : 0.0;

    if (mode === 0) {
      this.planetUniforms.uColorA.value.set(colors.ocean || "#0a2e5c");
      this.planetUniforms.uColorB.value.set(colors.land || "#2f6b4f");
      this.planetUniforms.uColorC.value.set(colors.highland || "#8c6d53");
      this.planetUniforms.uColorIce.value.set(colors.ice || "#dbeafe");
      this.cloudMesh.visible = true;
      this.cloudUniforms.uOpacity.value = 0.65;
    } else if (mode === 1) {
      this.planetUniforms.uColorA.value.set(colors.crust || "#1a1418");
      this.planetUniforms.uColorB.value.set(colors.lava || "#ff5500");
      this.planetUniforms.uColorC.value.set(colors.core || "#fde047");
      this.cloudMesh.visible = false;
    } else if (mode === 2) {
      this.planetUniforms.uColorA.value.set(colors.band_a || "#1d4ed8");
      this.planetUniforms.uColorB.value.set(colors.band_b || "#0ea5e9");
      this.planetUniforms.uColorC.value.set(colors.storm || "#e0f2fe");
      this.cloudMesh.visible = false;
    } else {
      this.planetUniforms.uColorA.value.set(colors.ocean || "#0369a1");
      this.planetUniforms.uColorB.value.set(colors.clouds || "#bae6fd");
      this.planetUniforms.uColorC.value.set(colors.deep || "#0f172a");
      this.cloudMesh.visible = true;
      this.cloudUniforms.uOpacity.value = 0.78;
    }

    const atmoCol = colors.atmosphere || "#38bdf8";
    this.planetUniforms.uAtmoColor.value.set(atmoCol);
    this.atmoUniforms.uColor.value.set(atmoCol);
    this.atmoUniforms.uIntensity.value = mode === 1 ? 0.65 : 1.05;

    // Rings
    this.ringMesh.visible = Boolean(planet.has_rings);
    if (planet.has_rings) {
      const rScale = Math.max(0.85, Math.min(1.45, (planet.ring_scale || 2.2) / 2.2));
      this.ringMesh.scale.setScalar(rScale);
      this.ringUniforms.uInnerColor.value.set(colors.ring_inner || "#fde68a");
      this.ringUniforms.uOuterColor.value.set(colors.ring_outer || "#93c5fd");
    }

    // Host Star Color
    const starCol = planet.star_color || "#ff7b47";
    this.starUniforms.uStarColor.value.set(starCol);
    this.coronaSprite.material.color.set(starCol);
    this.dirLight.color.set(starCol);

    // Exomoons
    const moonCount = planet.moons || 0;
    this.moons.forEach((m, idx) => {
      m.mesh.visible = idx < moonCount;
    });

    // Visual planet size scaling (clamped so gas giants feel grand without clipping)
    const r = planet.radius_earth || 1.0;
    this.targetScale = Math.max(0.78, Math.min(1.38, 0.8 + Math.log10(r + 1.0) * 0.48));
    this.planetRig.scale.setScalar(this.targetScale * 0.75);

    // Orbit ring scale in System view
    this.orbitRadius = planet.habitable_zone ? 7.9 : Math.max(4.4, Math.min(12.5, 4.4 + (planet.semi_major_axis_au || 0.2) * 2.2));
    this.orbitLine.scale.set(this.orbitRadius, 1, this.orbitRadius);
    this.orbitSpeed = Math.max(0.18, Math.min(1.2, 1.5 / Math.sqrt(Math.max(0.4, planet.orbital_period_days || 10))));
  }

  capturePNG() {
    this.renderer.render(this.scene, this.camera);
    return this.canvas.toDataURL("image/png");
  }

  resize() {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  }

  _animate() {
    requestAnimationFrame(() => this._animate());
    const dt = Math.min(this.clock.getDelta(), 0.05);
    const elapsed = this.clock.elapsedTime;

    this.planetUniforms.uTime.value = elapsed;
    this.cloudUniforms.uTime.value = elapsed;
    this.starUniforms.uTime.value = elapsed;

    // Smooth entry pop animation
    const curScale = this.planetRig.scale.x;
    const nextScale = curScale + (this.targetScale - curScale) * 0.1;
    this.planetRig.scale.setScalar(nextScale);

    // Gentle starfield parallax rotation
    this.starfield.rotation.y += dt * 0.008;

    if (this.autoRotate) {
      this.planetMesh.rotation.y += dt * 0.22;
      this.cloudMesh.rotation.y += dt * 0.28;
    }

    // Orbit exomoons
    this.moons.forEach((m) => {
      if (!m.mesh.visible) return;
      m.angle += dt * m.speed;
      m.mesh.position.set(
        Math.cos(m.angle) * m.dist,
        Math.sin(m.angle * 0.6) * 0.35,
        Math.sin(m.angle) * m.dist
      );
    });

    if (this.viewMode === "system") {
      this.orbitAngle += dt * this.orbitSpeed;
      const px = Math.cos(this.orbitAngle) * this.orbitRadius;
      const pz = Math.sin(this.orbitAngle) * this.orbitRadius;
      this.planetRig.position.set(px, 0, pz);
      this.planetRig.scale.setScalar(0.55);

      // Light points from planet toward star at origin
      const lightDir = new THREE.Vector3(-px, 0, -pz).normalize();
      this.planetUniforms.uLightDir.value.copy(lightDir);
      this.cloudUniforms.uLightDir.value.copy(lightDir);
      this.atmoUniforms.uLightDir.value.copy(lightDir);
      this.ringUniforms.uLightDir.value.copy(lightDir);
      this.ringUniforms.uPlanetCenter.value.set(px, 0, pz);
    } else {
      const lightDir = this.starGroup.position.clone().normalize();
      this.planetUniforms.uLightDir.value.copy(lightDir);
      this.cloudUniforms.uLightDir.value.copy(lightDir);
      this.atmoUniforms.uLightDir.value.copy(lightDir);
      this.ringUniforms.uLightDir.value.copy(lightDir);
      this.ringUniforms.uPlanetCenter.value.set(0, 0, 0);
    }

    // Smooth camera fly-to transitions
    if (this.desiredCamPos) {
      this.camera.position.lerp(this.desiredCamPos, 0.07);
      this.controls.target.lerp(this.desiredTarget, 0.07);
      if (this.camera.position.distanceTo(this.desiredCamPos) < 0.08) {
        this.desiredCamPos = null;
      }
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  }
}
