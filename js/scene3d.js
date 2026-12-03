import * as THREE from 'three';
import { RoomEnvironment } from '../vendor/three/RoomEnvironment.js';

/**
 * LUMIÈRE v2.0 Real-Time WebGL Sculpture Engine
 * - High-contrast obsidian liquid-chrome on light stone paper (slices cleanly behind Hero foreground
 *   & in front of monumental LUMIÈRE backdrop typography).
 * - Smoothly metamorphoses into radiant brushed champagne-titanium when scrolling into pitch-black
 *   Apple Keynote & Swiss Ledger chapters.
 * - Responds to scroll progress, Lenis scroll velocity, and magnetic pointer movement.
 */
export function initScene3D(canvas) {
  const state = {
    ready: false,
    drawCalls: 0,
    scrollProgress: 0,
    themeMix: 0,
  };
  window.__LUMIERE_3D__ = state;

  if (!canvas) {
    return {
      state,
      setMotionState() {},
    };
  }

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance',
    });
  } catch (err) {
    console.warn('WebGLRenderer unavailable:', err);
    return { state, setMotionState() {} };
  }

  const isMobile = window.innerWidth < 768;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.24;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();

  // Studio HDRI Reflection Environment
  const pmremGenerator = new THREE.PMREMGenerator(renderer);
  const roomEnv = new RoomEnvironment();
  const envTex = pmremGenerator.fromScene(roomEnv, 0.035).texture;
  scene.environment = envTex;
  roomEnv.dispose();
  pmremGenerator.dispose();

  const camera = new THREE.PerspectiveCamera(
    36,
    window.innerWidth / Math.max(window.innerHeight, 1),
    0.1,
    100
  );
  camera.position.set(0, 0.1, isMobile ? 10.4 : 8.4);

  // 4-Point Dramatic Studio Lighting
  const hemiLight = new THREE.HemisphereLight(0xffffff, 0x16141a, 0.9);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 2.7);
  keyLight.position.set(5.0, 6.2, 6.5);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xe5c89e, 2.1);
  rimLight.position.set(-5.8, -2.5, -4.2);
  scene.add(rimLight);

  const accentLight = new THREE.PointLight(0xffffff, 2.6, 20, 1.4);
  accentLight.position.set(1.8, 1.5, 4.4);
  scene.add(accentLight);

  // Diagonal Hero Sculptural Curve (cuts cleanly right across Hero letters)
  const rig = new THREE.Group();
  rig.position.set(isMobile ? 0.15 : 0.65, 0.05, 0);
  scene.add(rig);

  const LINK_COUNT = 72;
  const PEARL_COUNT = 26;

  const curvePts = [];
  for (let i = 0; i <= 40; i++) {
    const t = i / 40;
    const angle = t * Math.PI * 2.8;
    const rad = 1.05 + Math.sin(t * Math.PI) * 0.45;
    const x = Math.cos(angle) * rad * 0.92 + (t - 0.5) * 2.4;
    const y = (t - 0.5) * 4.9;
    const z = Math.sin(angle) * rad * 0.9;
    curvePts.push(new THREE.Vector3(x, y, z));
  }
  const contourCurve = new THREE.CatmullRomCurve3(curvePts);

  // Dark Obsidian Liquid-Chrome -> Champagne-Titanium Dual-Tone Material
  const darkChromeColor = new THREE.Color(0x1f1e26);
  const darkChromeEmissive = new THREE.Color(0x060608);
  const champagneColor = new THREE.Color(0xe5c79d);
  const champagneEmissive = new THREE.Color(0x1a1207);

  const linkGeo = new THREE.TorusGeometry(0.245, 0.072, 22, 48);
  const linkMat = new THREE.MeshPhysicalMaterial({
    color: darkChromeColor.clone(),
    emissive: darkChromeEmissive.clone(),
    metalness: 0.96,
    roughness: 0.12,
    clearcoat: 1.0,
    clearcoatRoughness: 0.08,
    envMapIntensity: 2.1,
  });

  const linksMesh = new THREE.InstancedMesh(linkGeo, linkMat, LINK_COUNT);
  linksMesh.frustumCulled = false;
  rig.add(linksMesh);

  const pearlGeo = new THREE.SphereGeometry(0.14, 28, 28);
  const pearlMat = new THREE.MeshPhysicalMaterial({
    color: 0xfbf9f6,
    metalness: 0.06,
    roughness: 0.05,
    transmission: 0.88,
    ior: 1.52,
    thickness: 0.85,
    clearcoat: 1.0,
    clearcoatRoughness: 0.04,
    envMapIntensity: 2.15,
  });

  const pearlsMesh = new THREE.InstancedMesh(pearlGeo, pearlMat, PEARL_COUNT);
  pearlsMesh.frustumCulled = false;
  rig.add(pearlsMesh);

  // Scratch allocations outside frame loop
  const dummy = new THREE.Object3D();
  const pt = new THREE.Vector3();
  const tan = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const quat = new THREE.Quaternion();
  const spinQuat = new THREE.Quaternion();
  const radial = new THREE.Vector3();
  const instanceTint = new THREE.Color();
  const tmpTintDark = new THREE.Color();
  const tmpTintGold = new THREE.Color();

  // Motion & Scroll targets fed externally by Lenis + GSAP
  let targetScroll = 0;
  let currentScroll = 0;
  let targetThemeMix = 0;
  let currentThemeMix = 0;
  let targetVelocity = 0;
  let currentVelocity = 0;
  let pointerX = 0;
  let pointerY = 0;
  let curPtrX = 0;
  let curPtrY = 0;

  function updateSculpture(elapsed, scrollP, vel, mix) {
    const breathe = Math.sin(elapsed * 0.72) * 0.04;
    const twistBoost = vel * 0.035;

    linkMat.color.lerpColors(darkChromeColor, champagneColor, mix);
    linkMat.emissive.lerpColors(darkChromeEmissive, champagneEmissive, mix);

    for (let i = 0; i < LINK_COUNT; i++) {
      const u = (i / (LINK_COUNT - 1) + elapsed * 0.014) % 1;
      contourCurve.getPointAt(u, pt);
      contourCurve.getTangentAt(u, tan).normalize();

      const scalePulse = 0.78 + 0.34 * Math.sin(u * Math.PI);
      dummy.position.copy(pt);
      quat.setFromUnitVectors(upVec, tan);
      spinQuat.setFromAxisAngle(tan, i * 0.62 + elapsed * 0.36 + scrollP * 2.6 + twistBoost);
      dummy.quaternion.copy(spinQuat).multiply(quat);
      dummy.scale.setScalar(scalePulse + breathe * 0.4);
      dummy.updateMatrix();
      linksMesh.setMatrixAt(i, dummy.matrix);

      // Subtle instance luminance variation without washing out obsidian/champagne contrast
      tmpTintDark.setRGB(
        0.78 + 0.22 * Math.cos(i * 0.28),
        0.78 + 0.2 * Math.cos(i * 0.28),
        0.84 + 0.16 * Math.cos(i * 0.28)
      );
      tmpTintGold.setHSL(0.095 + Math.sin(u * Math.PI) * 0.015, 0.36, 0.78 + 0.08 * Math.cos(i * 0.25));
      instanceTint.lerpColors(tmpTintDark, tmpTintGold, mix);
      linksMesh.setColorAt(i, instanceTint);
    }
    linksMesh.instanceMatrix.needsUpdate = true;
    if (linksMesh.instanceColor) linksMesh.instanceColor.needsUpdate = true;

    for (let j = 0; j < PEARL_COUNT; j++) {
      const u = (j / PEARL_COUNT + elapsed * 0.024) % 1;
      contourCurve.getPointAt(u, pt);
      const orbitA = j * 1.41 + elapsed * 0.58;
      const orbitR = 0.46 + 0.18 * Math.sin(elapsed * 0.85 + j);
      radial.set(Math.cos(orbitA) * orbitR, Math.sin(orbitA * 0.75) * 0.28, Math.sin(orbitA) * orbitR);
      dummy.position.copy(pt).add(radial);
      dummy.quaternion.identity();
      dummy.scale.setScalar(0.58 + 0.48 * ((j % 3) * 0.33 + 0.28));
      dummy.updateMatrix();
      pearlsMesh.setMatrixAt(j, dummy.matrix);
    }
    pearlsMesh.instanceMatrix.needsUpdate = true;
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      if (e.pointerType === 'mouse') {
        pointerX = (e.clientX / Math.max(window.innerWidth, 1) - 0.5) * 2;
        pointerY = (e.clientY / Math.max(window.innerHeight, 1) - 0.5) * 2;
      }
    },
    { passive: true }
  );

  function onResize() {
    const mobile = window.innerWidth < 768;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, mobile ? 1.5 : 2));
    renderer.setSize(window.innerWidth, window.innerHeight, false);
    camera.aspect = window.innerWidth / Math.max(window.innerHeight, 1);
    camera.position.z = mobile ? 10.4 : 8.4;
    camera.updateProjectionMatrix();
  }
  window.addEventListener('resize', onResize, { passive: true });

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const timer = new THREE.Timer();
  timer.connect(document);

  let rafId = 0;
  let isPaused = false;

  function renderFrame(dt) {
    const lerpFactor = 1 - Math.exp(-5.6 * Math.min(dt, 0.05));
    currentScroll += (targetScroll - currentScroll) * lerpFactor;
    currentThemeMix += (targetThemeMix - currentThemeMix) * lerpFactor;
    currentVelocity += (targetVelocity - currentVelocity) * lerpFactor;
    targetVelocity *= 0.92;
    curPtrX += (pointerX - curPtrX) * lerpFactor;
    curPtrY += (pointerY - curPtrY) * lerpFactor;

    const elapsed = timer.getElapsed();
    updateSculpture(elapsed, currentScroll, currentVelocity, currentThemeMix);

    const mobile = window.innerWidth < 768;
    // On Hero (desktop): slices right through giant LUMIÈRE; on Keynote (dark): frames cleanly on right stage; on mobile: sweeps upper-right above headline
    const heroX = mobile ? 0.72 : 0.72;
    const keynoteShiftX = mobile ? 0 : currentThemeMix * 1.45;
    const sweepX = Math.sin(currentScroll * Math.PI * 1.4) * (mobile ? 0.35 : 0.85);
    rig.position.x = heroX + keynoteShiftX + sweepX + curPtrX * 0.25;
    rig.position.y = (mobile ? 0.62 * (1 - currentThemeMix) : 0) + Math.cos(elapsed * 0.52) * 0.12 - curPtrY * 0.18;

    rig.rotation.y = elapsed * 0.15 + currentScroll * Math.PI * 2.0 + curPtrX * 0.28;
    rig.rotation.x = 0.2 + Math.sin(currentScroll * Math.PI * 1.2) * 0.34 + curPtrY * 0.16;
    rig.rotation.z = -0.35 + Math.cos(currentScroll * Math.PI) * 0.24;

    renderer.render(scene, camera);

    state.ready = true;
    state.drawCalls = renderer.info.render.calls;
    state.scrollProgress = Number(currentScroll.toFixed(3));
    state.themeMix = Number(currentThemeMix.toFixed(3));
  }

  function animate() {
    if (isPaused) return;
    rafId = requestAnimationFrame(animate);
    timer.update();
    const dt = timer.getDelta();
    renderFrame(dt || 0.016);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      isPaused = true;
      cancelAnimationFrame(rafId);
    } else if (!reducedMotion) {
      isPaused = false;
      animate();
    }
  });

  canvas.addEventListener(
    'webglcontextlost',
    (e) => {
      e.preventDefault();
      isPaused = true;
      cancelAnimationFrame(rafId);
    },
    false
  );

  canvas.addEventListener(
    'webglcontextrestored',
    () => {
      isPaused = false;
      if (!reducedMotion) animate();
    },
    false
  );

  if (reducedMotion) {
    updateSculpture(0.45, 0, 0, 0);
    renderer.render(scene, camera);
    state.ready = true;
    state.drawCalls = renderer.info.render.calls;
  } else {
    animate();
  }

  return {
    state,
    setMotionState({ progress, velocity, themeMix }) {
      if (typeof progress === 'number') targetScroll = Math.min(Math.max(progress, 0), 1);
      if (typeof velocity === 'number') targetVelocity = Math.max(Math.min(velocity, 18), -18);
      if (typeof themeMix === 'number') targetThemeMix = Math.min(Math.max(themeMix, 0), 1);
    },
  };
}
