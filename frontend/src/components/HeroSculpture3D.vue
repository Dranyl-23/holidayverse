<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import * as THREE from 'three';
import { ResourceTracker } from '@/world/core/ResourceTracker';
import { clampFrameDelta } from '@/world/core/qualityPresets';
import { createSplitGlassStarGeometries } from '@/world/geometry/splitGlassStarGeometry';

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
let leftGlassMesh: THREE.Mesh | null = null;
let rightGlassMesh: THREE.Mesh | null = null;
let causticShadowMesh: THREE.Mesh | null = null;

let rafId: number | null = null;
let lastMs = 0;
let elapsed = 0;
let isInViewport = true;
let isDocHidden = false;
let isPageScrolling = false;
let scrollResumeTimer: number | null = null;
let isDisposed = false;

function isCompactTouchDevice(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    Boolean(window.matchMedia?.('(pointer: coarse)').matches) ||
    window.innerWidth <= 820
  );
}

// Pointer parallax target & damped current values
let targetTiltX = 0;
let targetTiltY = 0;
let currentTiltX = 0;
let currentTiltY = 0;

/**
 * Builds a high-contrast product-photography softbox light tent baked via PMREMGenerator.
 * Crisp white strip softboxes create razor-sharp liquid specular ribbons along the blown glass,
 * while dark contrast flags sculpt deep ruby-amber refractive depth inside the curves.
 */
function createGlassStudioEnvironment(targetRenderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(targetRenderer);
  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0xf4efe8);

  const addPanel = (
    w: number,
    h: number,
    pos: [number, number, number],
    colorHex: number,
    intensity = 1,
  ) => {
    const col = new THREE.Color(colorHex).multiplyScalar(intensity);
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: col, side: THREE.DoubleSide }),
    );
    mesh.position.set(pos[0], pos[1], pos[2]);
    mesh.lookAt(0, 0, 0);
    envScene.add(mesh);
  };

  // Bright overhead & upper-left photographic strip softboxes (creates liquid white reflections)
  addPanel(14, 3.6, [-5.5, 9.5, 6.5], 0xffffff, 4.6);
  addPanel(4.5, 13, [9.2, 5.5, 4.8], 0xfff8eb, 3.6);
  addPanel(10, 2.8, [0, 11, -4.5], 0xffffff, 3.0);

  // Warm molten-tangerine bounce strips for fiery amber inner glass glow
  addPanel(12, 7, [0, -8.2, 4.5], 0xff7700, 2.1);
  addPanel(8, 8, [-10, -2, 3], 0xff5900, 1.75);

  // High-contrast studio negative-fill flags to sculpt deep dark-amber optical glass rim depth
  addPanel(7, 13, [-8.5, 1.2, -5.5], 0x1a0300, 1.0);
  addPanel(6.5, 11, [8.5, -1.8, -6.2], 0x240500, 1.0);
  addPanel(12, 4, [0, -4.5, -8.5], 0x2e0800, 1.0);

  const envTarget = pmrem.fromScene(envScene, 0.032);

  envScene.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry.dispose();
      if (Array.isArray(obj.material)) {
        obj.material.forEach((m) => m.dispose());
      } else {
        obj.material.dispose();
      }
    }
  });
  pmrem.dispose();

  tracker.trackCleanup(() => {
    envTarget.dispose();
    if (scene) scene.environment = null;
  });

  return envTarget.texture;
}

/**
 * Generates a soft, warm tangerine-tinted colored glass caustic shadow texture
 * resting naturally on the #F8F5F1 studio floor beneath the sculpture.
 */
function createCausticShadowTexture(): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, size, size);

  // Wide soft peach-tangerine caustic spill
  const outer = ctx.createRadialGradient(128, 128, 12, 128, 128, 118);
  outer.addColorStop(0, 'rgba(255, 102, 24, 0.34)');
  outer.addColorStop(0.45, 'rgba(255, 128, 56, 0.16)');
  outer.addColorStop(0.75, 'rgba(210, 118, 72, 0.06)');
  outer.addColorStop(1, 'rgba(248, 245, 241, 0)');
  ctx.fillStyle = outer;
  ctx.fillRect(0, 0, size, size);

  // Twin subtle warm contact shadow cores under the left & right bottom tips
  const drawSpot = (cx: number, cy: number, r: number, alpha: number) => {
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, r);
    g.addColorStop(0, `rgba(176, 56, 12, ${alpha})`);
    g.addColorStop(0.55, `rgba(255, 96, 20, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(255, 120, 48, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  };

  drawSpot(104, 138, 48, 0.36);
  drawSpot(160, 128, 44, 0.3);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tracker.trackTexture(tex);
}

function buildSculpture(targetScene: THREE.Scene, mobileOptimized: boolean): void {
  sculptureRoot = new THREE.Group();
  targetScene.add(sculptureRoot);

  // Desktop uses full optical refractive transmission; mobile uses single-pass clearcoat molten-glass
  // shading to avoid double-pass full-screen FBO copies during touch scrolling.
  const blownGlassMaterial = tracker.trackMaterial(
    mobileOptimized
      ? new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(0xff4e0a),
          emissive: new THREE.Color(0x521100),
          emissiveIntensity: 0.42,
          roughness: 0.06,
          metalness: 0.06,
          specularIntensity: 1.0,
          specularColor: new THREE.Color(0xffffff),
          clearcoat: 1.0,
          clearcoatRoughness: 0.03,
          envMapIntensity: 1.65,
        })
      : new THREE.MeshPhysicalMaterial({
          color: new THREE.Color(0xff9c1a),
          transmission: 0.96,
          opacity: 1,
          transparent: false,
          roughness: 0.028,
          metalness: 0.0,
          ior: 1.56,
          thickness: 2.35,
          attenuationColor: new THREE.Color(0xeb3600),
          attenuationDistance: 0.42,
          specularIntensity: 1.0,
          specularColor: new THREE.Color(0xffffff),
          clearcoat: 1.0,
          clearcoatRoughness: 0.02,
          envMapIntensity: 1.5,
        }),
  );

  // Lower voxel grid on mobile (44^3 vs 66^3 = 3.4x faster startup with crisp silhouette on small screens)
  const { leftHalf, rightHalf } = createSplitGlassStarGeometries(mobileOptimized ? 44 : 66);
  tracker.trackGeometry(leftHalf);
  tracker.trackGeometry(rightHalf);

  leftGlassMesh = new THREE.Mesh(leftHalf, blownGlassMaterial);
  rightGlassMesh = new THREE.Mesh(rightHalf, blownGlassMaterial);
  sculptureRoot.add(leftGlassMesh, rightGlassMesh);

  // Colored tangerine glass caustic shadow resting softly on the studio floor below
  const causticTex = createCausticShadowTexture();
  if (causticTex) {
    const floorGeo = tracker.trackGeometry(new THREE.PlaneGeometry(4.6, 2.2));
    const floorMat = tracker.trackMaterial(
      new THREE.MeshBasicMaterial({
        map: causticTex,
        transparent: true,
        depthWrite: false,
      }),
    );
    causticShadowMesh = new THREE.Mesh(floorGeo, floorMat);
    causticShadowMesh.rotation.x = -Math.PI / 2;
    causticShadowMesh.position.set(0.05, -1.72, 0.1);
    targetScene.add(causticShadowMesh);
  }

  // Set iconic diagonal 3/4 blown-glass composition matching the studio reference
  applySculpturePose(0);
}

function applySculpturePose(t: number): void {
  if (!sculptureRoot || !leftGlassMesh || !rightGlassMesh) return;

  // Serene buoyant floating breath + iconic editorial diagonal tilt (~28° CCW) + 3/4 depth angle
  const floatY = Math.sin(t * 1.05) * 0.09;
  sculptureRoot.position.y = floatY;
  sculptureRoot.rotation.z = 0.48 + Math.sin(t * 0.42) * 0.055;
  sculptureRoot.rotation.y = -0.34 + Math.sin(t * 0.55) * 0.28 + currentTiltY;
  sculptureRoot.rotation.x = 0.1 + Math.cos(t * 0.48) * 0.08 + currentTiltX;

  // Subtle magnetic split-gap breathing between the two blown-glass halves
  const splitBreath = Math.sin(t * 0.92) * 0.032;
  leftGlassMesh.position.x = -splitBreath;
  leftGlassMesh.rotation.y = Math.sin(t * 0.72) * 0.045;
  rightGlassMesh.position.x = splitBreath;
  rightGlassMesh.rotation.y = -Math.sin(t * 0.72) * 0.045;

  // Keep floor caustic shadow breathing gently with the sculpture's float & yaw
  if (causticShadowMesh) {
    const scale = 1 - floatY * 0.45;
    causticShadowMesh.scale.set(scale, scale, 1);
    causticShadowMesh.position.x = 0.05 + currentTiltY * 0.22;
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
  if (
    rafId !== null ||
    isDisposed ||
    props.reducedMotion ||
    !isInViewport ||
    isDocHidden ||
    isPageScrolling
  ) {
    return;
  }
  lastMs = performance.now();

  const tick = (nowMs: number) => {
    if (isDisposed || props.reducedMotion || !isInViewport || isDocHidden || isPageScrolling) {
      rafId = null;
      return;
    }
    rafId = window.requestAnimationFrame(tick);

    const dt = clampFrameDelta((nowMs - lastMs) / 1000);
    lastMs = nowMs;
    elapsed += dt;

    // Silky damped cursor parallax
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
    const mobileOptimized = isCompactTouchDevice();
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);

    renderer = new THREE.WebGLRenderer({
      antialias: !mobileOptimized,
      alpha: false,
      powerPreference: mobileOptimized ? 'default' : 'high-performance',
    });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.96;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobileOptimized ? 1.5 : 2));
    renderer.setSize(width, height);
    renderer.domElement.style.display = 'block';
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.touchAction = 'pan-y';
    host.appendChild(renderer.domElement);

    // Match warm page cream (#F8F5F1) natively so optical glass transmission refracts true daylight cream
    scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf8f5f1);
    scene.environment = createGlassStudioEnvironment(renderer);

    camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 40);
    camera.position.set(0, 0.08, 6.85);
    camera.lookAt(0, -0.05, 0);

    // Crisp studio softbox direct lights to reinforce specular highlights
    const keyLight = new THREE.DirectionalLight(0xffffff, 2.2);
    keyLight.position.set(-4.5, 6.5, 6.5);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xfff2e4, 1.6);
    rimLight.position.set(5.5, 4.0, -3.5);
    scene.add(rimLight);

    const warmUnderFill = new THREE.PointLight(0xff6a00, 4.8, 12);
    warmUnderFill.position.set(0.4, -2.6, 2.6);
    scene.add(warmUnderFill);

    buildSculpture(scene, mobileOptimized);
    renderSingleFrame();

    // Pause WebGL hero loop during active page scroll so mobile compositor stays locked at 60/120Hz
    const onScroll = () => {
      if (!isPageScrolling) {
        isPageScrolling = true;
        stopLoop();
      }
      if (scrollResumeTimer !== null) {
        window.clearTimeout(scrollResumeTimer);
      }
      scrollResumeTimer = window.setTimeout(() => {
        scrollResumeTimer = null;
        isPageScrolling = false;
        startLoop();
      }, 130);
    };
    tracker.trackEventListener(window, 'scroll', onScroll, { passive: true });
    tracker.trackCleanup(() => {
      if (scrollResumeTimer !== null) {
        window.clearTimeout(scrollResumeTimer);
        scrollResumeTimer = null;
      }
    });

    // Automatically pause when scrolled past hero so the 3D Village below gets 100% GPU headroom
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
  targetTiltY = nx * 0.42;
  targetTiltX = ny * 0.28;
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
    <!-- Live Studio-Lit Optical Blown-Glass 3D Sculpture -->
    <div v-if="!useVectorFallback" ref="canvasHostRef" class="hv-sculpture-canvas" />

    <!-- Graceful non-WebGL Vector Fallback (matching split glossy silhouette) -->
    <svg
      v-else
      class="hv-fallback-sculpture"
      :class="{ 'hv-fallback-sculpture--animated': !reducedMotion }"
      viewBox="0 0 240 240"
      fill="none"
    >
      <defs>
        <linearGradient id="hvGlassOrange" x1="15%" y1="10%" x2="88%" y2="90%">
          <stop offset="0%" stop-color="#ff8a24" />
          <stop offset="50%" stop-color="#ff4d00" />
          <stop offset="100%" stop-color="#d92900" />
        </linearGradient>
      </defs>
      <g transform="rotate(-26 120 120)">
        <rect x="86" y="24" width="26" height="192" rx="13" fill="url(#hvGlassOrange)" />
        <rect
          x="34"
          y="78"
          width="74"
          height="26"
          rx="13"
          fill="url(#hvGlassOrange)"
          transform="rotate(28 86 91)"
        />
        <rect x="26" y="109" width="84" height="26" rx="13" fill="url(#hvGlassOrange)" />
        <rect
          x="42"
          y="142"
          width="68"
          height="26"
          rx="13"
          fill="url(#hvGlassOrange)"
          transform="rotate(-38 86 155)"
        />
        <rect x="128" y="26" width="26" height="186" rx="13" fill="url(#hvGlassOrange)" />
        <rect
          x="130"
          y="78"
          width="66"
          height="25"
          rx="12.5"
          fill="url(#hvGlassOrange)"
          transform="rotate(-32 142 90)"
        />
        <rect x="132" y="108" width="76" height="25" rx="12.5" fill="url(#hvGlassOrange)" />
        <rect
          x="132"
          y="138"
          width="66"
          height="25"
          rx="12.5"
          fill="url(#hvGlassOrange)"
          transform="rotate(30 142 150)"
        />
      </g>
    </svg>
  </div>
</template>

<style scoped>
.hv-sculpture-stage {
  position: relative;
  width: min(560px, 100%);
  aspect-ratio: 1.06 / 1;
  display: grid;
  place-items: center;
  user-select: none;
  cursor: grab;
}

.hv-sculpture-stage:active {
  cursor: grabbing;
}

.hv-sculpture-canvas {
  position: relative;
  width: 100%;
  height: 100%;
  touch-action: pan-y;
}

.hv-fallback-sculpture {
  width: 84%;
  height: 84%;
  filter: drop-shadow(0 24px 28px rgba(255, 86, 20, 0.24));
}

.hv-fallback-sculpture--animated {
  animation: hv-float-gentle 5.8s ease-in-out infinite;
}

@keyframes hv-float-gentle {
  0%,
  100% {
    transform: translateY(0px) rotate(0deg);
  }
  50% {
    transform: translateY(-9px) rotate(3deg);
  }
}
</style>
