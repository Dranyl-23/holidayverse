<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import { clampFrameDelta } from '@/world/core/qualityPresets';

const props = defineProps<{
  reducedMotion: boolean;
  webglSupported: boolean;
}>();

const stageRef = ref<HTMLElement | null>(null);
const canvasHostRef = ref<HTMLElement | null>(null);
const useVectorFallback = ref(!props.webglSupported);

// Keep all Three.js objects strictly outside Vue reactivity
const tracker = new ResourceTracker();
let renderer: THREE.WebGLRenderer | null = null;
let scene: THREE.Scene | null = null;
let camera: THREE.PerspectiveCamera | null = null;

let sculptureRoot: THREE.Group | null = null;
let starCoreGroup: THREE.Group | null = null;
let glassHaloGroup: THREE.Group | null = null;
let goldRingMesh: THREE.Mesh | null = null;
let emeraldOrb: THREE.Mesh | null = null;
let goldOrb: THREE.Mesh | null = null;
let crystalOrb: THREE.Mesh | null = null;

let rafId: number | null = null;
let lastMs = 0;
let elapsed = 0;
let isInViewport = true;
let isDocHidden = false;
let isDisposed = false;

// Pointer parallax target & damped current values
let targetTiltX = 0;
let targetTiltY = 0;
let currentTiltX = 0;
let currentTiltY = 0;

function createSculptedHaloGeometry(): THREE.TubeGeometry {
  const points: THREE.Vector3[] = [];
  const count = 64;
  for (let i = 0; i < count; i++) {
    const theta = (i / count) * Math.PI * 2;
    const x = Math.cos(theta) * 1.78;
    const y = Math.sin(theta) * 1.56;
    const z = Math.sin(theta * 2) * 0.24;
    points.push(new THREE.Vector3(x, y, z));
  }
  const curve = new THREE.CatmullRomCurve3(points, true, 'centripetal');
  return new THREE.TubeGeometry(curve, 144, 0.115, 32, true);
}

function buildSculpture(targetScene: THREE.Scene): void {
  sculptureRoot = new THREE.Group();
  targetScene.add(sculptureRoot);

  // 1. Deep, saturated museum-grade lacquered Holly Vermilion (#FF4310 under ACES tone mapping)
  const vermilionLacquer = tracker.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xe62e00,
      emissive: 0x2a0600,
      emissiveIntensity: 0.35,
      roughness: 0.14,
      metalness: 0.06,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      reflectivity: 0.95,
      envMapIntensity: 1.05,
    }),
  );

  // 2. Precision Brushed Champagne Gold metallic trim
  const champagneGold = tracker.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xdcb46c,
      roughness: 0.22,
      metalness: 0.92,
      clearcoat: 0.35,
      clearcoatRoughness: 0.14,
      envMapIntensity: 1.25,
    }),
  );

  // 3. Satin Warm Cream Porcelain core medallion
  const satinIvory = tracker.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0xf6f0e6,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.65,
      clearcoatRoughness: 0.14,
      envMapIntensity: 0.85,
    }),
  );

  // 4. Sculpted Frosted Emerald-Tinted Studio Crystal Glass (rich silhouette & depth on cream canvas)
  const frostedEmeraldGlass = tracker.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x9fd8bc,
      emissive: 0x052e1b,
      emissiveIntensity: 0.16,
      roughness: 0.14,
      metalness: 0.12,
      transparent: true,
      opacity: 0.46,
      depthWrite: false,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      iridescence: 0.55,
      iridescenceIOR: 1.38,
      envMapIntensity: 1.25,
    }),
  );

  // 5. Deep Lacquered Forest Evergreen accent pearl (#006034)
  const evergreenLacquer = tracker.trackMaterial(
    new THREE.MeshPhysicalMaterial({
      color: 0x005c31,
      emissive: 0x001a0d,
      emissiveIntensity: 0.25,
      roughness: 0.11,
      metalness: 0.12,
      clearcoat: 1.0,
      clearcoatRoughness: 0.04,
      envMapIntensity: 1.2,
    }),
  );

  // Core 6-point sculpted vermilion asterisk star (bold centerpiece)
  starCoreGroup = new THREE.Group();
  const armGeo = tracker.trackGeometry(new THREE.CapsuleGeometry(0.32, 1.72, 28, 40));
  for (let i = 0; i < 3; i++) {
    const arm = new THREE.Mesh(armGeo, vermilionLacquer);
    arm.rotation.z = (i * Math.PI) / 3;
    arm.scale.set(1, 1, 0.76);
    starCoreGroup.add(arm);
  }

  // Sleek Swiss-watch champagne-gold bezel & warm porcelain center inlay
  const bezelGeo = tracker.trackGeometry(new THREE.TorusGeometry(0.41, 0.044, 28, 72));
  const frontBezel = new THREE.Mesh(bezelGeo, champagneGold);
  frontBezel.position.z = 0.215;
  starCoreGroup.add(frontBezel);

  const backBezel = new THREE.Mesh(bezelGeo, champagneGold);
  backBezel.position.z = -0.215;
  starCoreGroup.add(backBezel);

  const corePearlGeo = tracker.trackGeometry(new THREE.SphereGeometry(0.39, 40, 40));
  const corePearl = new THREE.Mesh(corePearlGeo, satinIvory);
  corePearl.scale.set(1, 1, 0.82);
  starCoreGroup.add(corePearl);

  sculptureRoot.add(starCoreGroup);

  // Smooth architectural frosted-emerald crystal halo weaving around the star
  glassHaloGroup = new THREE.Group();
  const haloGeo = tracker.trackGeometry(createSculptedHaloGeometry());
  const haloMesh = new THREE.Mesh(haloGeo, frostedEmeraldGlass);
  glassHaloGroup.add(haloMesh);
  glassHaloGroup.rotation.set(0.54, -0.34, 0.26);
  sculptureRoot.add(glassHaloGroup);

  // Delicate tilted champagne-gold hairline orbit
  const goldOrbitGeo = tracker.trackGeometry(new THREE.TorusGeometry(1.94, 0.02, 18, 128));
  goldRingMesh = new THREE.Mesh(goldOrbitGeo, champagneGold);
  goldRingMesh.rotation.set(-0.58, 0.42, 0.16);
  sculptureRoot.add(goldRingMesh);

  // Three floating studio accent spheres (evergreen lacquer, brushed gold, smoked emerald crystal)
  const emeraldGeo = tracker.trackGeometry(new THREE.SphereGeometry(0.24, 40, 40));
  emeraldOrb = new THREE.Mesh(emeraldGeo, evergreenLacquer);
  sculptureRoot.add(emeraldOrb);

  const goldBeadGeo = tracker.trackGeometry(new THREE.SphereGeometry(0.145, 36, 36));
  goldOrb = new THREE.Mesh(goldBeadGeo, champagneGold);
  sculptureRoot.add(goldOrb);

  const crystalDropGeo = tracker.trackGeometry(new THREE.SphereGeometry(0.18, 36, 36));
  crystalOrb = new THREE.Mesh(crystalDropGeo, frostedEmeraldGlass);
  sculptureRoot.add(crystalOrb);

  // Compose iconic initial studio hero pose
  applySculpturePose(0);
}

function applySculpturePose(t: number): void {
  if (!sculptureRoot || !starCoreGroup || !glassHaloGroup) return;

  // Serene vertical breathing levitation + damped pointer parallax tilt
  sculptureRoot.position.y = Math.sin(t * 1.05) * 0.1;
  sculptureRoot.rotation.x = 0.1 + currentTiltX;
  sculptureRoot.rotation.y = -0.18 + currentTiltY;

  // Glossy vermilion asterisk smooth sculptural sway & slow axial reveal
  starCoreGroup.rotation.y = Math.sin(t * 0.52) * 0.42 + t * 0.14;
  starCoreGroup.rotation.x = Math.sin(t * 0.68) * 0.13;
  starCoreGroup.rotation.z = Math.sin(t * 0.34) * 0.16;

  // Frosted emerald crystal halo counter-precession
  glassHaloGroup.rotation.x = 0.54 + Math.sin(t * 0.42) * 0.16;
  glassHaloGroup.rotation.y = -0.34 - t * 0.24;
  glassHaloGroup.rotation.z = 0.26 + Math.cos(t * 0.36) * 0.14;

  if (goldRingMesh) {
    goldRingMesh.rotation.x = -0.58 + Math.cos(t * 0.34) * 0.12;
    goldRingMesh.rotation.y = 0.42 + t * 0.18;
  }

  if (emeraldOrb) {
    const a = t * 0.48 + 0.62;
    emeraldOrb.position.set(
      Math.cos(a) * 1.82,
      Math.sin(a * 1.1) * 0.96,
      Math.sin(a) * 0.78,
    );
  }

  if (goldOrb) {
    const a = -t * 0.6 + 3.55;
    goldOrb.position.set(
      Math.cos(a) * 1.92,
      Math.sin(a) * 0.88,
      Math.cos(a * 0.9) * 0.72,
    );
  }

  if (crystalOrb) {
    const a = t * 0.38 + 2.2;
    crystalOrb.position.set(
      Math.cos(a) * 1.56,
      Math.sin(a) * 1.24,
      Math.sin(a + 0.7) * 0.84,
    );
  }
}

function renderSingleFrame(): void {
  if (!renderer || !scene || !camera || isDisposed) return;
  renderer.render(scene, camera);
}

function stopLoop(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function startLoop(): void {
  if (rafId !== null || isDisposed || props.reducedMotion || !isInViewport || isDocHidden) {
    return;
  }
  lastMs = performance.now();

  const tick = (nowMs: number) => {
    if (isDisposed || props.reducedMotion || !isInViewport || isDocHidden) {
      rafId = null;
      return;
    }
    rafId = window.requestAnimationFrame(tick);

    const dt = clampFrameDelta((nowMs - lastMs) / 1000);
    lastMs = nowMs;
    elapsed += dt;

    // Silky damped pointer parallax
    const ease = 1 - Math.exp(-dt * 6.5);
    currentTiltX += (targetTiltX - currentTiltX) * ease;
    currentTiltY += (targetTiltY - currentTiltY) * ease;

    applySculpturePose(elapsed);
    renderSingleFrame();
  };

  rafId = window.requestAnimationFrame(tick);
}

function initThreeSculpture(): void {
  if (renderer || isDisposed) return;
  const host = canvasHostRef.value;
  if (!host || !props.webglSupported) {
    useVectorFallback.value = true;
    return;
  }
  useVectorFallback.value = false;

  try {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);

    renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
    renderer.setClearColor(0x000000, 0);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    host.appendChild(renderer.domElement);

    scene = new THREE.Scene();

    // Procedural HDR studio softbox environment for authentic lacquer, gold & glass reflections
    const pmrem = new THREE.PMREMGenerator(renderer);
    const roomEnv = new RoomEnvironment();
    const envTarget = pmrem.fromScene(roomEnv, 0.04);
    scene.environment = envTarget.texture;
    roomEnv.dispose();
    pmrem.dispose();
    tracker.trackCleanup(() => {
      envTarget.dispose();
      if (scene) scene.environment = null;
    });

    camera = new THREE.PerspectiveCamera(34, width / height, 0.1, 40);
    camera.position.set(0, 0.12, 6.45);
    camera.lookAt(0, 0, 0);

    // Sculpted editorial studio lighting preserving rich vermilion & emerald depth
    const hemi = new THREE.HemisphereLight(0xfffaf2, 0x0f4d2e, 0.55);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfff4e6, 1.55);
    keyLight.position.set(4.5, 6.0, 5.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xffcdb8, 1.15);
    rimLight.position.set(-5.0, 2.8, -4.5);
    scene.add(rimLight);

    const emeraldFill = new THREE.PointLight(0x00a85a, 1.35, 11);
    emeraldFill.position.set(2.8, -3.2, 2.4);
    scene.add(emeraldFill);

    buildSculpture(scene);
    renderSingleFrame();

    // Pause automatically when scrolled out of view so 3D Village below gets 100% GPU headroom
    if (typeof IntersectionObserver !== 'undefined' && stageRef.value) {
      const io = new IntersectionObserver(
        (entries) => {
          isInViewport = entries.some((entry) => entry.isIntersecting);
          if (isInViewport) {
            startLoop();
          } else {
            stopLoop();
          }
        },
        { threshold: 0.05 },
      );
      io.observe(stageRef.value);
      tracker.trackCleanup(() => io.disconnect());
    }

    const ro = new ResizeObserver(() => {
      if (!host || !renderer || !camera || isDisposed) return;
      const w = Math.max(1, host.clientWidth);
      const h = Math.max(1, host.clientHeight);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
      renderSingleFrame();
    });
    ro.observe(host);
    tracker.trackCleanup(() => ro.disconnect());

    const onVisibility = () => {
      isDocHidden = document.hidden;
      if (isDocHidden) {
        stopLoop();
      } else {
        startLoop();
      }
    };
    tracker.trackEventListener(document, 'visibilitychange', onVisibility);

    const onContextLost = (ev: Event) => {
      ev.preventDefault();
      stopLoop();
      useVectorFallback.value = true;
    };
    tracker.trackEventListener(renderer.domElement, 'webglcontextlost', onContextLost);

    startLoop();
  } catch {
    useVectorFallback.value = true;
  }
}

function onPointerMove(ev: PointerEvent): void {
  if (props.reducedMotion || !stageRef.value) return;
  const rect = stageRef.value.getBoundingClientRect();
  const nx = ((ev.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
  const ny = ((ev.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1;
  targetTiltY = nx * 0.34;
  targetTiltX = ny * 0.24;
}

function onPointerLeave(): void {
  targetTiltX = 0;
  targetTiltY = 0;
}

watch(
  () => props.reducedMotion,
  (reduced) => {
    if (reduced) {
      stopLoop();
      targetTiltX = 0;
      targetTiltY = 0;
      currentTiltX = 0;
      currentTiltY = 0;
      applySculpturePose(0);
      renderSingleFrame();
    } else {
      startLoop();
    }
  },
);

watch(
  () => props.webglSupported,
  async (supported) => {
    if (supported && !renderer && !isDisposed) {
      useVectorFallback.value = false;
      await nextTick();
      initThreeSculpture();
    } else if (!supported) {
      useVectorFallback.value = true;
    }
  },
);

onMounted(() => {
  if (props.webglSupported) {
    initThreeSculpture();
  }
});

onBeforeUnmount(() => {
  isDisposed = true;
  stopLoop();
  tracker.disposeAll();
  if (renderer) {
    const dom = renderer.domElement;
    renderer.dispose();
    if (dom.parentNode) {
      dom.parentNode.removeChild(dom);
    }
    renderer = null;
  }
  scene = null;
  camera = null;
});
</script>

<template>
  <div
    ref="stageRef"
    class="hv-sculpture-stage"
    aria-hidden="true"
    @pointermove="onPointerMove"
    @pointerleave="onPointerLeave"
  >
    <!-- Soft warm studio light aura + grounded floor shadow -->
    <div class="hv-studio-aura" />
    <div class="hv-studio-shadow" :class="{ 'hv-studio-shadow--still': reducedMotion }" />

    <!-- Live Studio-Lit Three.js Sculpture -->
    <div v-if="!useVectorFallback" ref="canvasHostRef" class="hv-sculpture-canvas" />

    <!-- Graceful non-WebGL Vector Fallback (zero bottom text) -->
    <svg
      v-else
      class="hv-fallback-sculpture"
      :class="{ 'hv-fallback-sculpture--animated': !reducedMotion }"
      viewBox="0 0 240 240"
      fill="none"
    >
      <defs>
        <linearGradient id="hvFallbackGloss" x1="20%" y1="10%" x2="85%" y2="90%">
          <stop offset="0%" stop-color="#ff6a3d" />
          <stop offset="48%" stop-color="#ff4310" />
          <stop offset="100%" stop-color="#bd2400" />
        </linearGradient>
      </defs>
      <ellipse
        cx="120"
        cy="120"
        rx="94"
        ry="76"
        transform="rotate(-22 120 120)"
        stroke="rgba(0, 96, 52, 0.28)"
        stroke-width="14"
        fill="rgba(159, 216, 188, 0.22)"
      />
      <rect x="98" y="22" width="44" height="196" rx="22" fill="url(#hvFallbackGloss)" />
      <rect
        x="98"
        y="22"
        width="44"
        height="196"
        rx="22"
        fill="url(#hvFallbackGloss)"
        transform="rotate(60 120 120)"
      />
      <rect
        x="98"
        y="22"
        width="44"
        height="196"
        rx="22"
        fill="url(#hvFallbackGloss)"
        transform="rotate(120 120 120)"
      />
      <circle cx="120" cy="120" r="24" fill="#f6f0e6" stroke="#dcb46c" stroke-width="4" />
    </svg>
  </div>
</template>

<style scoped>
.hv-sculpture-stage {
  position: relative;
  width: min(420px, 100%);
  aspect-ratio: 1 / 1;
  display: grid;
  place-items: center;
  user-select: none;
  cursor: grab;
}

.hv-sculpture-stage:active {
  cursor: grabbing;
}

.hv-studio-aura {
  position: absolute;
  inset: 10%;
  border-radius: 50%;
  background:
    radial-gradient(
      circle at 42% 38%,
      rgba(255, 67, 16, 0.14) 0%,
      rgba(0, 150, 82, 0.11) 46%,
      rgba(248, 245, 241, 0) 74%
    );
  filter: blur(22px);
  pointer-events: none;
}

.hv-studio-shadow {
  position: absolute;
  bottom: 7%;
  left: 50%;
  width: 50%;
  height: 10%;
  transform: translateX(-50%);
  border-radius: 50%;
  background: radial-gradient(
    ellipse at center,
    rgba(18, 42, 29, 0.17) 0%,
    rgba(18, 42, 29, 0.06) 52%,
    rgba(18, 42, 29, 0) 76%
  );
  filter: blur(8px);
  pointer-events: none;
  animation: hv-shadow-breathe 5.8s ease-in-out infinite;
}

.hv-studio-shadow--still {
  animation: none;
}

.hv-sculpture-canvas {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
}

.hv-fallback-sculpture {
  position: relative;
  z-index: 1;
  width: 78%;
  height: 78%;
  filter: drop-shadow(0 24px 36px rgba(255, 67, 16, 0.22));
}

.hv-fallback-sculpture--animated {
  animation: hv-float-gentle 5.8s ease-in-out infinite;
}

@keyframes hv-shadow-breathe {
  0%,
  100% {
    transform: translateX(-50%) scale(1);
    opacity: 0.9;
  }
  50% {
    transform: translateX(-50%) scale(0.86);
    opacity: 0.56;
  }
}

@keyframes hv-float-gentle {
  0%,
  100% {
    transform: translateY(0px) rotate(0deg);
  }
  50% {
    transform: translateY(-10px) rotate(6deg);
  }
}
</style>
