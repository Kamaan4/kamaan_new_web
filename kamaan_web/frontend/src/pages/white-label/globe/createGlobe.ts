import * as THREE from 'three';

/**
 * Photoreal "silver Earth" globe for the White-Label hero — modelled on the reference:
 * a greyscale, metallic, embossed Earth on a light-grey field, with faint graticule
 * lines and bright white star-sparkles at major cities. Intentionally off-brand.
 *
 * Self-managing: pauses when scrolled off-screen or the tab is hidden, honours the
 * user's reduce-motion preference, and lightens the load on small/touch screens.
 *
 * Surfaces come from maps hosted locally under media/white-label:
 *   elev_bump_4k.jpg → relief / bump (the continent emboss)
 *   water_4k.png     → land/sea mask (subtle land vs ocean tone; mask only on mobile)
 */

export interface GlobeColors {
  /** Continents (raised land) — light silver. */
  land: string;
  /** Oceans — slightly cooler silver. */
  ocean: string;
  /** Page/background grey the rim fades into. */
  bg: string;
  /** Star-sparkle colour — white. */
  sparkle: string;
}

export interface GlobeHandle {
  dispose(): void;
}

const GLOBE_RADIUS = 1;
const FULL_TURN_SECONDS = 90; // very slow, elegant

const RELIEF_URL = '/media/white-label/elev_bump_4k.jpg';
const MASK_URL_HI = '/media/white-label/water_4k.png';
const MASK_URL_LO = '/media/white-label/earth-water.png';

/** Cities that get a star-sparkle (northern-hemisphere clustering, like the reference). */
const SPARKLE_CITIES: [number, number, number][] = [
  // lat, lng, relative size
  [51.5, -0.12, 1.0], // London
  [48.85, 2.35, 0.8], // Paris
  [55.75, 37.62, 0.9], // Moscow
  [39.9, 116.4, 1.0], // Beijing
  [28.61, 77.2, 0.75], // Delhi
  [40.71, -74.0, 0.85], // New York
  [25.2, 55.3, 0.7], // Dubai
];

function latLngToVector3(lat: number, lng: number, radius: number): THREE.Vector3 {
  const phi = (90 - lat) * (Math.PI / 180);
  const theta = (lng + 180) * (Math.PI / 180);
  return new THREE.Vector3(
    -radius * Math.sin(phi) * Math.cos(theta),
    radius * Math.cos(phi),
    radius * Math.sin(phi) * Math.sin(theta),
  );
}

/** Soft core + 4-point star streaks — a lens-style sparkle. */
function makeStarTexture(): THREE.Texture {
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const ctx = c.getContext('2d')!;
  const cx = s / 2;
  const cy = s / 2;

  const core = ctx.createRadialGradient(cx, cy, 0, cx, cy, s * 0.16);
  core.addColorStop(0, 'rgba(255,255,255,1)');
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(cx, cy, s * 0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.globalCompositeOperation = 'lighter';
  const drawAxis = (angle: number, len: number, wid: number) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(angle);
    const grad = ctx.createLinearGradient(-len, 0, len, 0);
    grad.addColorStop(0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-len, 0);
    ctx.lineTo(0, -wid);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, wid);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };
  drawAxis(0, s * 0.46, 2.4);
  drawAxis(Math.PI / 2, s * 0.46, 2.4);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** A soft vertical-gradient environment so the metal reads as brushed silver. */
function makeEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.5, '#f0f0f3');
  g.addColorStop(1, '#d6d6dc');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 16, 128);
  const src = new THREE.CanvasTexture(c);
  src.mapping = THREE.EquirectangularReflectionMapping;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromEquirectangular(src).texture;
  src.dispose();
  pmrem.dispose();
  return env;
}

/** Latitude + longitude rings, just off the surface — the "glass globe" grid. */
function buildGraticule(radius: number, color: THREE.Color): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.LineBasicMaterial({
    color,
    transparent: true,
    opacity: 0.28,
    depthWrite: false,
    fog: true,
  });
  for (let lat = -75; lat <= 75; lat += 15) {
    const pts: THREE.Vector3[] = [];
    for (let lng = -180; lng <= 180; lng += 3) pts.push(latLngToVector3(lat, lng, radius));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  for (let lng = -180; lng < 180; lng += 15) {
    const pts: THREE.Vector3[] = [];
    for (let lat = -88; lat <= 88; lat += 3) pts.push(latLngToVector3(lat, lng, radius));
    group.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat));
  }
  return group;
}

export async function createGlobe(canvas: HTMLCanvasElement, colors: GlobeColors): Promise<GlobeHandle> {
  const reduceMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isCompact =
    typeof window !== 'undefined' &&
    (window.matchMedia('(max-width: 768px)').matches ||
      window.matchMedia('(pointer: coarse)').matches);

  const maxPixelRatio = isCompact ? 1.5 : 2;

  const landColor = new THREE.Color(colors.land || '#e2e2e4');
  const oceanColor = new THREE.Color(colors.ocean || '#d4d4d8');
  const bgColor = new THREE.Color(colors.bg || '#ececee');
  const sparkleColor = new THREE.Color(colors.sparkle || '#ffffff');

  // Flipped to true in dispose() so a late-arriving texture load is dropped
  // instead of touching a torn-down renderer/material.
  let disposed = false;
  // Whether the render loop is currently running (declared early so the
  // background texture loader can repaint once if the loop is parked).
  let running = false;

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false });
  renderer.setClearColor(bgColor, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(bgColor.getHex(), 3.1, 5.0); // soft rim fade into the grey
  scene.environment = makeEnvironment(renderer);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  camera.position.set(0, 0, 3.4);

  // The globe sits low so the headline floats over its top edge.
  const globe = new THREE.Group();
  globe.rotation.x = 0.3;
  globe.rotation.y = -1.9;
  globe.rotation.z = 0.1;
  globe.position.y = -0.78;
  globe.scale.setScalar(1.22);
  scene.add(globe);

  // --- Lighting: bright, even, soft top key for the emboss; env fills ------
  scene.add(new THREE.AmbientLight(0xffffff, 0.5));
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd6d6da, 0.4));
  const key = new THREE.DirectionalLight(0xffffff, 0.85);
  key.position.set(0.6, 2.6, 1.6);
  scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.45);
  fill.position.set(-2.0, -0.4, 1.4);
  scene.add(fill);

  // --- Earth mesh ---------------------------------------------------------
  const sphereGeo = new THREE.SphereGeometry(GLOBE_RADIUS, 128, 128);
  const sphereMat = new THREE.MeshStandardMaterial({
    color: landColor,
    roughness: 0.5,
    metalness: 0.3,
    envMapIntensity: 1.25,
    transparent: true, // oceans are see-through so the grid + far side show through
    depthWrite: false,
  });
  const earth = new THREE.Mesh(sphereGeo, sphereMat);
  earth.renderOrder = 0;
  globe.add(earth);

  // Subtle land/ocean tone + relief emboss; recolour happens on the GPU.
  // Loaded in the BACKGROUND (not awaited) so the globe paints instantly as a
  // flat silver sphere and the continent detail fades up when the maps arrive —
  // the heavy textures never block the hero's first frame.
  void (async () => {
    try {
      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const loader = new THREE.TextureLoader();
      const [maskTex, reliefTex] = await Promise.all([
        loader.loadAsync(isCompact ? MASK_URL_LO : MASK_URL_HI),
        loader.loadAsync(RELIEF_URL),
      ]);
      if (disposed) {
        maskTex.dispose();
        reliefTex.dispose();
        return;
      }
      maskTex.colorSpace = THREE.LinearSRGBColorSpace;
      maskTex.anisotropy = maxAniso;
      reliefTex.anisotropy = maxAniso;

      const landLin = landColor.clone().convertSRGBToLinear();
      const oceanLin = oceanColor.clone().convertSRGBToLinear();

      // In the mask, land is dark (~0), ocean is light (~1).
      sphereMat.onBeforeCompile = (shader) => {
        shader.uniforms.uLand = { value: landLin };
        shader.uniforms.uOcean = { value: oceanLin };
        shader.uniforms.uLandRough = { value: 0.62 };
        shader.uniforms.uOceanRough = { value: 0.42 };
        shader.uniforms.uLandAlpha = { value: 0.94 };
        shader.uniforms.uOceanAlpha = { value: 0.48 };
        shader.fragmentShader =
          'uniform vec3 uLand;\nuniform vec3 uOcean;\nuniform float uLandRough;\nuniform float uOceanRough;\nuniform float uLandAlpha;\nuniform float uOceanAlpha;\n' +
          shader.fragmentShader
            .replace(
              '#include <map_fragment>',
              'float _land = 1.0 - smoothstep(0.40, 0.52, texture2D(map, vMapUv).r);\n' +
                'diffuseColor.rgb *= mix(uOcean, uLand, _land);\n' +
                'diffuseColor.a = mix(uOceanAlpha, uLandAlpha, _land);',
            )
            .replace(
              '#include <roughnessmap_fragment>',
              'float _lr = 1.0 - smoothstep(0.40, 0.52, texture2D(map, vMapUv).r);\n' +
                'float roughnessFactor = mix(uOceanRough, uLandRough, _lr);',
            );
      };

      sphereMat.color = new THREE.Color(0xffffff);
      sphereMat.map = maskTex;
      sphereMat.bumpMap = reliefTex;
      sphereMat.bumpScale = 4.0; // pronounced continent emboss
      sphereMat.needsUpdate = true;

      // If the hero is parked off-screen (loop paused) when the maps land,
      // repaint once so the detail still appears.
      if (!running) renderer.render(scene, camera);
    } catch (err) {
      console.warn('[white-label] globe textures failed; using flat sphere', err);
    }
  })();

  // --- Graticule (drawn over the translucent globe so far-side lines show) -
  const graticule = buildGraticule(GLOBE_RADIUS * 1.002, new THREE.Color('#8a8a93'));
  graticule.renderOrder = 1;
  globe.add(graticule);

  // --- Star sparkles ------------------------------------------------------
  const starTex = makeStarTexture();
  type Spark = { sprite: THREE.Sprite; base: number; phase: number; speed: number };
  const sparks: Spark[] = [];
  SPARKLE_CITIES.forEach(([lat, lng, size], i) => {
    const mat = new THREE.SpriteMaterial({
      map: starTex,
      color: sparkleColor,
      transparent: true,
      depthTest: true,
      depthWrite: false,
      blending: THREE.NormalBlending, // keep the orange reading true on the light field
      fog: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.position.copy(latLngToVector3(lat, lng, GLOBE_RADIUS * 1.015));
    const scale = 0.07 + size * 0.08;
    sprite.scale.setScalar(scale);
    sprite.renderOrder = 2;
    globe.add(sprite);
    sparks.push({ sprite, base: 0.85, phase: i * 1.7, speed: 1.2 + (i % 3) * 0.5 });
  });

  // --- Atmosphere (very subtle bright rim) --------------------------------
  const atmoMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.16,
    side: THREE.BackSide,
  });
  const atmosphere = new THREE.Mesh(new THREE.SphereGeometry(GLOBE_RADIUS * 1.04, 64, 64), atmoMat);
  globe.add(atmosphere);

  // --- Sizing -------------------------------------------------------------
  function resize() {
    const w = canvas.clientWidth || 1;
    const h = canvas.clientHeight || 1;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }
  resize();

  // Paint the first frame straight away (flat silver globe) so the hero never
  // shows an empty gap waiting on textures or the animation loop to start.
  renderer.render(scene, camera);

  // --- Interaction (subtle parallax) -------------------------------------
  const pointer = { x: 0, y: 0 };
  function onPointerMove(e: PointerEvent) {
    pointer.x = (e.clientX / window.innerWidth - 0.5) * 2;
    pointer.y = (e.clientY / window.innerHeight - 0.5) * 2;
  }
  if (!isCompact && !reduceMotion) window.addEventListener('pointermove', onPointerMove, { passive: true });

  // --- Loop ---------------------------------------------------------------
  const spin = (Math.PI * 2) / FULL_TURN_SECONDS;
  const clock = new THREE.Clock();
  let elapsed = 0;
  let raf = 0;

  function applyTwinkle() {
    for (const s of sparks) {
      s.sprite.material.opacity = s.base * (0.55 + 0.45 * Math.sin(elapsed * s.speed + s.phase));
    }
  }

  function frame() {
    const dt = Math.min(clock.getDelta(), 0.05);
    elapsed += dt;
    if (!reduceMotion) {
      globe.rotation.y += spin * dt;
      globe.rotation.x += (0.3 + pointer.y * 0.1 - globe.rotation.x) * 0.04;
      scene.rotation.y += (pointer.x * 0.1 - scene.rotation.y) * 0.04;
      applyTwinkle();
    }
    renderer.render(scene, camera);
    if (running) raf = requestAnimationFrame(frame);
  }

  function start() {
    if (running) return;
    running = true;
    clock.start();
    raf = requestAnimationFrame(frame);
  }
  function stop() {
    running = false;
    cancelAnimationFrame(raf);
  }

  if (reduceMotion) {
    applyTwinkle();
    renderer.render(scene, camera);
  }

  const io = new IntersectionObserver(
    (entries) => {
      if (reduceMotion) return;
      const visible = entries.some((e) => e.isIntersecting);
      if (visible && document.visibilityState === 'visible') start();
      else stop();
    },
    { threshold: 0.05 },
  );
  io.observe(canvas);

  function onVisibility() {
    if (reduceMotion) return;
    if (document.visibilityState === 'visible') start();
    else stop();
  }
  document.addEventListener('visibilitychange', onVisibility);

  const ro = new ResizeObserver(() => resize());
  ro.observe(canvas);

  return {
    dispose() {
      disposed = true;
      stop();
      io.disconnect();
      ro.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pointermove', onPointerMove);
      scene.traverse((obj) => {
        const any = obj as unknown as { geometry?: THREE.BufferGeometry; material?: THREE.Material };
        any.geometry?.dispose?.();
        any.material?.dispose?.();
      });
      sphereMat.map?.dispose();
      sphereMat.bumpMap?.dispose();
      starTex.dispose();
      scene.environment?.dispose();
      renderer.dispose();
    },
  };
}
