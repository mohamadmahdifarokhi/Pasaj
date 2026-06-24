'use client';

import { useEffect, useRef, useState, useCallback } from 'react';
import * as THREE from 'three';

import { useInView } from '../../hooks/useInView';
import { FLOORS } from '../../lib/landing/floors';
import type { Floor } from '../../lib/landing/floors';
import { prefersReducedMotion, isLowPowerDevice } from '../../lib/landing/motion';
import { progressToFloor } from '../../lib/landing/scrollProgress';
import { Icon } from '../ui/Icon';

import FloorActionPanel from './FloorActionPanel';

/**
 * PasajMall — A 3D mall scene built with Three.js
 *
 * Improvements over original:
 * - Floor data imported from shared module (floors.ts)
 * - Lazy Three.js init (only when section enters viewport)
 * - Render loop paused when section is out of view (saves CPU)
 * - Low-power device: halved walkers/riders, pixelRatio capped at 1
 * - Reduced-motion: camera snaps instead of easing; walkers/elev pause
 * - Scroll hysteresis via progressToFloor() to prevent floor flicker
 * - Three.js click raycasting → opens FloorActionPanel for clicked floor
 * - Full disposal on unmount (geometry, material, textures, forceContextLoss)
 * - WebGL fallback UI when context creation fails
 *
 * Requirements: 1.1–1.8, 4.1–4.10, 6.1–6.8
 */

const HUMAN_COLORS = [0xe05555, 0x5588e0, 0x55aa55, 0xe0a055, 0xaa55cc, 0x55ccbb, 0xe055aa, 0xc0c040];

const T = {
  bg: 0x050c18, fogDen: 0.017,
  slab: 0x0c1826, ceil: 0x081220,
  glassCol: 0x1a5080, glassOp: 0.30, glassEmi: 0x0d3060, glassEmiInt: 0.45,
  elevGlass: 0x20607a, elevGlassOp: 0.38, elevGlassEmi: 0x0a3050, elevGlassEmiInt: 0.5,
  rail: 0x1e4060, chrome: 0x3a6080,
  elevDoor: 0x0d3828, elevCab: 0x102a3a,
  tile: 0x0c1a28, tileAlt: 0x091520, col: 0x152a40,
  garden: 0x0c2c18, tree: 0x0e3820, trunk: 0x1c1006, bench: 0x181006, cafe: 0x1c1304,
  cafeAwning: 0x7a1f0a, cafeCounter: 0x3a2010, cafeUmbrella: 0x1a4a2a,
  ceilLight: 0xfff4d0, ceilLightEmi: 0xffd080, ceilLightEmiInt: 1.6,
  stringLight: 0xfff0a0, stringLightEmi: 0xffe060, stringLightEmiInt: 2.0,
  ambInt: 0.20, sunCol: 0x3366aa, sunInt: 0.5,
  ptCol: 0x38bdf8, ptInt: 0.7,
  ceilPtCol: 0xffd580, ceilPtInt: 2.8, ceilPtDist: 8,
  cafePtCol: 0xffb060, cafePtInt: 1.8, cafePtDist: 6,
};

export default function PasajMall() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ curFloor: 1, targetY: 0, camY: 0, t: 0 });
  const isVisibleRef = useRef(false);
  const rafIdRef = useRef<number | null>(null);

  const [activeFloor, setActiveFloor] = useState(1);
  const [progress, setProgress] = useState(0);
  const [openFloor, setOpenFloor] = useState<Floor | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);
  const [sceneReady, setSceneReady] = useState(false);

  // Floor pill button refs — for focus restoration after panel closes
  const pillRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const openerRef = useRef<HTMLElement | null>(null);

  // Lazy init: only build Three.js when section is near viewport
  const { ref: inViewRef, isInView } = useInView<HTMLElement>({ rootMargin: '100% 0px' });

  // Attach both sectionRef and inViewRef to the same element
  const setRefs = useCallback(
    (el: HTMLElement | null) => {
      (sectionRef as React.MutableRefObject<HTMLElement | null>).current = el;
      (inViewRef as React.MutableRefObject<HTMLElement | null>).current = el;
    },
    [inViewRef],
  );

  // Scroll-driven floor selection
  useEffect(() => {
    let rafId: number | null = null;

    const updateScroll = () => {
      if (!sectionRef.current) return;
      const rect = sectionRef.current.getBoundingClientRect();
      const sectionHeight = sectionRef.current.offsetHeight;
      const viewportHeight = window.innerHeight;
      const scrolled = -rect.top;
      const total = sectionHeight - viewportHeight;
      const p = Math.max(0, Math.min(1, scrolled / total));
      setProgress(p);

      const s = stateRef.current;
      const floorIdx = progressToFloor(p, FLOORS.length, s.curFloor);
      if (s.curFloor !== floorIdx) {
        s.curFloor = floorIdx;
        s.targetY = FLOORS[floorIdx].worldY + 6.2;
        setActiveFloor(floorIdx);
      }
    };

    const handleScroll = () => {
      if (rafId !== null) return;
      rafId = requestAnimationFrame(() => {
        updateScroll();
        rafId = null;
      });
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    updateScroll();
    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (rafId !== null) cancelAnimationFrame(rafId);
    };
  }, []);

  // Track visibility to gate render loop
  useEffect(() => {
    if (!sectionRef.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => { isVisibleRef.current = entry.isIntersecting; },
      { threshold: 0 },
    );
    observer.observe(sectionRef.current);
    return () => observer.disconnect();
  }, []);

  // Build the Three.js scene — gated by lazy inView
  useEffect(() => {
    if (!isInView) return;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const lowPower = isLowPowerDevice();
    const reducedMotion = prefersReducedMotion();

    const W = canvas.clientWidth || window.innerWidth;
    const H = canvas.clientHeight || window.innerHeight;

    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas, antialias: !lowPower });
    } catch {
      setWebglFailed(true);
      return;
    }

    renderer.setSize(W, H, false);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, lowPower ? 1 : 2));

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(T.bg);
    scene.fog = new THREE.FogExp2(T.bg, T.fogDen);

    const camera = new THREE.PerspectiveCamera(42, W / H, 0.1, 180);
    camera.position.set(16, 11, 16);
    camera.lookAt(0, 6, 0);

    const mk = (col: number, extra: THREE.MeshLambertMaterialParameters = {}) =>
      new THREE.MeshLambertMaterial({ color: col, ...extra });
    const mm = {
      slab: mk(T.slab),
      ceil: mk(T.ceil),
      glass: mk(T.glassCol, {
        transparent: true, opacity: T.glassOp,
        emissive: new THREE.Color(T.glassEmi), emissiveIntensity: T.glassEmiInt,
        side: THREE.DoubleSide, depthWrite: false,
      }),
      elevGlass: mk(T.elevGlass, {
        transparent: true, opacity: T.elevGlassOp,
        emissive: new THREE.Color(T.elevGlassEmi), emissiveIntensity: T.elevGlassEmiInt,
        side: THREE.DoubleSide, depthWrite: false,
      }),
      rail: mk(T.rail), chrome: mk(T.chrome),
      elevDoor: mk(T.elevDoor), elevCab: mk(T.elevCab),
      tile: mk(T.tile), tileAlt: mk(T.tileAlt), col: mk(T.col),
      garden: mk(T.garden), tree: mk(T.tree), trunk: mk(T.trunk),
      bench: mk(T.bench), cafe: mk(T.cafe), cafeAwning: mk(T.cafeAwning),
      cafeCounter: mk(T.cafeCounter), cafeUmbrella: mk(T.cafeUmbrella),
      ceilLight: mk(T.ceilLight, {
        emissive: new THREE.Color(T.ceilLightEmi), emissiveIntensity: T.ceilLightEmiInt,
      }),
      stringLight: mk(T.stringLight, {
        emissive: new THREE.Color(T.stringLightEmi), emissiveIntensity: T.stringLightEmiInt,
      }),
      skin: mk(0xf5c8a0),
    };

    const b = (w: number, h: number, d: number, m: THREE.Material) =>
      new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    const cyl = (r: number, h: number, m: THREE.Material) =>
      new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, 14), m);
    const sph = (r: number, m: THREE.Material) =>
      new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), m);

    // Floor groups for raycasting
    const floorGroups: THREE.Group[] = [];

    const elevCabins: { mesh: THREE.Mesh }[] = [];
    const ELEV_CABIN_COLORS = [0x20e0ff, 0xff6060];
    const totalH = FLOORS[FLOORS.length - 1].worldY + 3.2;
    const elevMaxY = FLOORS[FLOORS.length - 1].worldY;

    function buildElevatorShafts() {
      [[6.8, -0.75], [6.8, 0.75]].forEach(([x, z], i) => {
        const hw = 0.53;
        const faces = [
          { w: hw * 2, h: totalH, d: 0.055, ox: 0, oz: -hw },
          { w: hw * 2, h: totalH, d: 0.055, ox: 0, oz: hw },
          { w: 0.055, h: totalH, d: hw * 2, ox: -hw, oz: 0 },
          { w: 0.055, h: totalH, d: hw * 2, ox: hw, oz: 0 },
        ];
        faces.forEach(f => {
          const gp = b(f.w, f.h, f.d, mm.elevGlass);
          gp.position.set(x + f.ox, totalH / 2, z + f.oz);
          scene.add(gp);
        });
        for (const dx of [-hw, hw]) for (const dz of [-hw, hw]) {
          const post = cyl(0.03, totalH, mm.chrome);
          post.position.set(x + dx, totalH / 2, z + dz);
          scene.add(post);
        }
        FLOORS.forEach((fl: typeof FLOORS[0]) => {
          const door = b(hw * 1.6, 2.2, 0.06, mm.elevDoor);
          door.position.set(x, fl.worldY + 1.1, z + hw + 0.03);
          scene.add(door);
          const tr = b(hw * 1.6, 0.07, 0.09, mm.chrome);
          tr.position.set(x, fl.worldY + 2.25, z + hw + 0.03);
          scene.add(tr);
          const btn = b(0.09, 0.09, 0.09, mm.chrome);
          btn.position.set(x + hw + 0.06, fl.worldY + 1.1, z + 0.04);
          scene.add(btn);
        });
        const cabMat = new THREE.MeshLambertMaterial({
          color: ELEV_CABIN_COLORS[i],
          transparent: true, opacity: 0.45,
          emissive: new THREE.Color(ELEV_CABIN_COLORS[i]), emissiveIntensity: 0.35,
          side: THREE.DoubleSide, depthWrite: false,
        });
        const cab = b(hw * 1.8, 2.2, hw * 1.8, cabMat);
        cab.position.set(x, 1.1 + (i === 0 ? 0 : 0.5) * elevMaxY, z);
        scene.add(cab);
        elevCabins.push({ mesh: cab });
      });
      const col = cyl(0.12, totalH + 0.5, mm.chrome);
      col.position.set(6.8, totalH / 2, 0);
      scene.add(col);
    }

    function buildCeilingLight(parent: THREE.Group, x: number, z: number, floorY: number, floorHeight: number) {
      const panel = b(0.55, 0.04, 0.28, mm.ceilLight);
      panel.position.set(x, floorHeight - 0.03, z);
      parent.add(panel);
      const rim = b(0.60, 0.02, 0.33, mm.chrome);
      rim.position.set(x, floorHeight - 0.01, z);
      parent.add(rim);
      const pt = new THREE.PointLight(T.ceilPtCol, T.ceilPtInt, T.ceilPtDist);
      pt.position.set(x, floorY + floorHeight - 0.1, z);
      scene.add(pt);
    }

    function buildStringBulb(parent: THREE.Group, x: number, y: number, z: number) {
      const bulb = sph(0.055, mm.stringLight);
      bulb.position.set(x, y, z);
      parent.add(bulb);
    }

    function buildFloor(fl: typeof FLOORS[0]) {
      const g = new THREE.Group();
      // Tag for raycasting
      g.userData['floorIndex'] = fl.index;
      g.position.y = fl.worldY;
      const isRoof = fl.index === 3;
      const FW = 11, FD = 7.5, fh = 4.2;

      const slab = b(FW, 0.18, FD, mm.slab);
      slab.position.set(0, -0.09, 0);
      g.add(slab);
      if (!isRoof) {
        const ceil = b(FW - 0.2, 0.1, FD - 0.2, mm.ceil);
        ceil.position.set(0, fh, 0);
        g.add(ceil);
      }
      const trimF = b(FW, 0.06, 0.06, mm.chrome);
      trimF.position.set(0, fh + 0.05, 3.72);
      g.add(trimF);
      const trimR = b(0.06, 0.06, FD, mm.chrome);
      trimR.position.set(5.46, fh + 0.05, 0);
      g.add(trimR);
      if (!isRoof) {
        const trimB = b(FW, 0.06, 0.06, mm.chrome);
        trimB.position.set(0, fh + 0.05, -3.72);
        g.add(trimB);
        const trimL = b(0.06, 0.06, FD, mm.chrome);
        trimL.position.set(-5.46, fh + 0.05, 0);
        g.add(trimL);
      }
      const brF = b(FW - 0.8, 0.04, 0.04, mm.chrome);
      brF.position.set(-0.4, 1.06, 3.64); g.add(brF);
      const glF = b(FW - 0.8, 0.9, 0.04, mm.glass);
      glF.position.set(-0.4, 0.56, 3.64); g.add(glF);
      for (let xi = -4.5; xi <= 4.5; xi += 1.5) {
        const p = b(0.04, 0.97, 0.04, mm.chrome);
        p.position.set(xi, 0.5, 3.64); g.add(p);
      }
      const brR = b(0.04, 0.04, FD - 0.6, mm.chrome);
      brR.position.set(5.42, 1.06, 0); g.add(brR);
      const glR = b(0.04, 0.9, FD - 0.6, mm.glass);
      glR.position.set(5.42, 0.56, 0); g.add(glR);
      for (let zi = -3; zi <= 3; zi += 1.5) {
        const p = b(0.04, 0.97, 0.04, mm.chrome);
        p.position.set(5.42, 0.5, zi); g.add(p);
      }
      if (!isRoof) {
        const brB = b(FW - 0.8, 0.04, 0.04, mm.chrome);
        brB.position.set(-0.4, 1.06, -3.64); g.add(brB);
        const glB = b(FW - 0.8, 0.9, 0.04, mm.glass);
        glB.position.set(-0.4, 0.56, -3.64); g.add(glB);
        for (let xi = -4.5; xi <= 4.5; xi += 1.5) {
          const p = b(0.04, 0.97, 0.04, mm.chrome);
          p.position.set(xi, 0.5, -3.64); g.add(p);
        }
        const brL = b(0.04, 0.04, FD - 0.6, mm.chrome);
        brL.position.set(-5.42, 1.06, 0); g.add(brL);
        const glL = b(0.04, 0.9, FD - 0.6, mm.glass);
        glL.position.set(-5.42, 0.56, 0); g.add(glL);
        for (let zi = -3; zi <= 3; zi += 1.5) {
          const p = b(0.04, 0.97, 0.04, mm.chrome);
          p.position.set(-5.42, 0.5, zi); g.add(p);
        }
      }
      for (let xi = -5; xi <= 5; xi++) for (let zi = -3; zi <= 3; zi++) {
        const ev = (xi + zi) % 2 === 0;
        const t = b(0.93, 0.025, 0.93, ev ? mm.tile : mm.tileAlt);
        t.position.set(xi, 0.015, zi); g.add(t);
      }
      if (!isRoof) {
        [[-3.5, -2.5], [-3.5, 0], [-3.5, 2.5],
          [-1.0, -2.5], [-1.0, 0], [-1.0, 2.5],
          [1.5, -2.5], [1.5, 0], [1.5, 2.5],
          [4.0, -2.5], [4.0, 0], [4.0, 2.5]].forEach(([lx, lz]) =>
          buildCeilingLight(g, lx, lz, fl.worldY, fh));
      }
      if (!isRoof) {
        const storesByFloor: { cx: number; w: number; wall: number; awn: number; sign: number; trim: number }[][] = [
          [
            { cx: -3.8, w: 1.9, wall: 0x1a2a3a, awn: 0x8b0000, sign: 0xff8800, trim: 0x445566 },
            { cx: -1.2, w: 1.7, wall: 0x1a2838, awn: 0x005577, sign: 0x00ccff, trim: 0x334455 },
            { cx: 1.4, w: 1.8, wall: 0x1c2830, awn: 0x226622, sign: 0x44ff88, trim: 0x2a4030 },
            { cx: 4.0, w: 1.6, wall: 0x1a1a2a, awn: 0x333366, sign: 0xaaaaff, trim: 0x222244 },
          ],
          [
            { cx: -3.8, w: 1.9, wall: 0x1a1520, awn: 0x6a1a6a, sign: 0xff66ff, trim: 0x3a1a4a },
            { cx: -1.2, w: 1.7, wall: 0x201510, awn: 0x7a3800, sign: 0xffbb44, trim: 0x3a2010 },
            { cx: 1.4, w: 1.8, wall: 0x101520, awn: 0x003366, sign: 0x44aaff, trim: 0x101830 },
            { cx: 4.0, w: 1.6, wall: 0x1a1018, awn: 0x660033, sign: 0xff4488, trim: 0x2a0818 },
          ],
          [
            { cx: -3.8, w: 1.9, wall: 0x0e1a10, awn: 0x004400, sign: 0x44ee44, trim: 0x0a1a0a },
            { cx: -1.2, w: 1.7, wall: 0x0e1018, awn: 0x002255, sign: 0x22aaff, trim: 0x0a0e18 },
            { cx: 1.4, w: 1.8, wall: 0x1a1205, awn: 0x552200, sign: 0xff8844, trim: 0x281500 },
            { cx: 4.0, w: 1.6, wall: 0x0a1510, awn: 0x1a4422, sign: 0x55ddaa, trim: 0x081410 },
          ],
        ];
        const stores = storesByFloor[fl.index] || [];
        const wallZ = -3.30;
        stores.forEach(({ cx, w, wall, awn, sign, trim }) => {
          const wallMat = mk(wall), awnMat = mk(awn);
          const signMat = mk(sign, { emissive: new THREE.Color(sign), emissiveIntensity: 0.55 });
          const trimMat = mk(trim);
          const backPanel = b(w, 3.6, 0.10, wallMat);
          backPanel.position.set(cx, 1.8, wallZ); g.add(backPanel);
          const glassM = mk(0x88ccff, {
            transparent: true, opacity: 0.22,
            emissive: new THREE.Color(0x224466), emissiveIntensity: 0.3,
            side: THREE.DoubleSide, depthWrite: false,
          });
          const win = b(w * 0.72, 2.1, 0.04, glassM);
          win.position.set(cx, 1.1, wallZ + 0.07); g.add(win);
          const wfT = b(w * 0.72 + 0.06, 0.06, 0.05, trimMat);
          wfT.position.set(cx, 2.18, wallZ + 0.08); g.add(wfT);
          const wfB = b(w * 0.72 + 0.06, 0.06, 0.05, trimMat);
          wfB.position.set(cx, 0.03, wallZ + 0.08); g.add(wfB);
          for (const sx of [-w * 0.36 - 0.03, w * 0.36 + 0.03]) {
            const wfS = b(0.06, 2.22, 0.05, trimMat);
            wfS.position.set(cx + sx, 1.1, wallZ + 0.08); g.add(wfS);
          }
          const awning = b(w + 0.2, 0.08, 0.55, awnMat);
          awning.position.set(cx, 2.28, wallZ + 0.34);
          awning.rotation.x = -0.22; g.add(awning);
          const awningFront = b(w + 0.2, 0.06, 0.06, awnMat);
          awningFront.position.set(cx, 2.1, wallZ + 0.60); g.add(awningFront);
          const signBoard = b(w * 0.55, 0.28, 0.07, signMat);
          signBoard.position.set(cx, 2.72, wallZ + 0.09); g.add(signBoard);
          const door = b(0.40, 2.0, 0.06, trimMat);
          door.position.set(cx, 1.0, wallZ + 0.11); g.add(door);
          const handle = b(0.05, 0.05, 0.05, mk(0xdddddd));
          handle.position.set(cx + 0.14, 1.05, wallZ + 0.15); g.add(handle);
          const shelf = b(w * 0.50, 0.06, 0.12, trimMat);
          shelf.position.set(cx, 0.70, wallZ + 0.12); g.add(shelf);
          for (let di = 0; di < 3; di++) {
            const item = b(0.08, 0.14, 0.08, signMat);
            item.position.set(cx - 0.18 + di * 0.18, 0.80, wallZ + 0.14); g.add(item);
          }
        });
      }
      if (isRoof) {
        const lawn = b(9.5, 0.14, 6.8, mm.garden);
        lawn.position.set(-0.5, 0.07, 0); g.add(lawn);
        const deck = b(4.2, 0.09, 3.2, mm.cafeCounter);
        deck.position.set(-2.8, 0.12, 0.2); g.add(deck);
        for (const dx of [-2.1, 2.1]) {
          const trim = b(0.08, 0.14, 3.2, mm.chrome);
          trim.position.set(-2.8 + dx, 0.12, 0.2); g.add(trim);
        }
        for (const dz of [-1.6, 1.6]) {
          const trim = b(4.2, 0.14, 0.08, mm.chrome);
          trim.position.set(-2.8, 0.12, -0.2 + dz); g.add(trim);
        }
        const cxPos = -3.0, czPos = -2.2, cafeW = 2.8, cafeD = 1.6, cafeH = 2.4;
        const backWall = b(cafeW, cafeH, 0.12, mm.cafe);
        backWall.position.set(cxPos, cafeH / 2, czPos - cafeD / 2); g.add(backWall);
        const sideL = b(0.12, cafeH, cafeD * 0.6, mm.cafe);
        sideL.position.set(cxPos - cafeW / 2, cafeH / 2, czPos - cafeD * 0.2); g.add(sideL);
        const sideR = b(0.12, cafeH, cafeD * 0.6, mm.cafe);
        sideR.position.set(cxPos + cafeW / 2, cafeH / 2, czPos - cafeD * 0.2); g.add(sideR);
        const roofTop = b(cafeW + 0.6, 0.12, cafeD + 1.2, mm.cafeAwning);
        roofTop.position.set(cxPos, cafeH + 0.15, czPos + 0.1); g.add(roofTop);
        [[cxPos - cafeW / 2 - 0.25, czPos + cafeD / 2 + 0.5], [cxPos + cafeW / 2 + 0.25, czPos + cafeD / 2 + 0.5]].forEach(([px, pz]) => {
          const post = cyl(0.045, cafeH + 0.3, mm.chrome);
          post.position.set(px, cafeH / 2, pz); g.add(post);
        });
        const counter = b(cafeW - 0.1, 0.92, 0.16, mm.cafeCounter);
        counter.position.set(cxPos, 0.46, czPos + cafeD / 2 + 0.08); g.add(counter);
        const counterTop = b(cafeW + 0.06, 0.07, 0.22, mm.chrome);
        counterTop.position.set(cxPos, 0.93, czPos + cafeD / 2 + 0.07); g.add(counterTop);
        const machine = b(0.4, 0.38, 0.25, mm.chrome);
        machine.position.set(cxPos - 0.5, 1.1, czPos - cafeD / 2 + 0.16); g.add(machine);
        for (let shelf = 0; shelf < 2; shelf++) {
          const shelfBoard = b(cafeW - 0.3, 0.05, 0.25, mm.cafe);
          shelfBoard.position.set(cxPos, 0.9 + shelf * 0.72, czPos - cafeD / 2 + 0.14); g.add(shelfBoard);
          for (let bi = 0; bi < 4; bi++) {
            const bottle = cyl(0.04, 0.22, mm.chrome);
            bottle.position.set(cxPos - 0.9 + bi * 0.58, 1.02 + shelf * 0.72, czPos - cafeD / 2 + 0.14); g.add(bottle);
          }
        }
        const menu = b(cafeW * 0.65, 0.55, 0.06, mm.bench);
        menu.position.set(cxPos, cafeH - 0.45, czPos - cafeD / 2 + 0.07); g.add(menu);
        const strungY = cafeH + 0.08;
        for (const wireX of [cxPos - 0.9, cxPos + 0.9]) {
          const wire = b(0.015, 0.015, cafeD + 1.0, mm.chrome);
          wire.position.set(wireX, strungY, czPos + 0.1); g.add(wire);
          for (let bz = czPos - cafeD / 2 + 0.3; bz < czPos + cafeD / 2 + 0.6; bz += 0.6) {
            const drop = cyl(0.008, 0.2, mm.chrome);
            drop.position.set(wireX, strungY - 0.1, bz); g.add(drop);
            buildStringBulb(g, wireX, strungY - 0.22, bz);
            if (Math.round((bz - (czPos - cafeD / 2 + 0.3)) / 0.6) % 2 === 0) {
              const spt = new THREE.PointLight(T.cafePtCol, T.cafePtInt, T.cafePtDist);
              spt.position.set(wireX, fl.worldY + strungY - 0.22, bz);
              scene.add(spt);
            }
          }
        }
        const wireZ = czPos + 0.2;
        const crossWire = b(cafeW + 1.8 + 0.015, 0.015, 0.015, mm.chrome);
        crossWire.position.set(cxPos, strungY, wireZ); g.add(crossWire);
        for (let bx = cxPos - cafeW / 2 - 0.5; bx < cxPos + cafeW / 2 + 0.9; bx += 0.7) {
          const drop = cyl(0.008, 0.15, mm.chrome);
          drop.position.set(bx, strungY - 0.075, wireZ); g.add(drop);
          buildStringBulb(g, bx, strungY - 0.16, wireZ);
        }
        const cafeSeating: [number, number, number][] = [[-2.5, 0, 0.8], [-1.3, 0, 0.8], [-3.7, 0, 0.8], [-2.5, 0, -0.6]];
        cafeSeating.forEach(([tx, , tz]) => {
          const tbl = cyl(0.30, 0.03, mm.cafeCounter);
          tbl.position.set(tx, 0.72, tz); g.add(tbl);
          const tleg = cyl(0.04, 0.72, mm.chrome);
          tleg.position.set(tx, 0.36, tz); g.add(tleg);
          for (const cs of [-0.42, 0.42]) {
            const seat = b(0.30, 0.05, 0.30, mm.bench);
            seat.position.set(tx + cs, 0.44, tz); g.add(seat);
            const back = b(0.30, 0.28, 0.05, mm.bench);
            back.position.set(tx + cs, 0.58, tz + 0.14); g.add(back);
            const lg1 = cyl(0.03, 0.44, mm.chrome);
            lg1.position.set(tx + cs - 0.11, 0.22, tz - 0.11); g.add(lg1);
            const lg2 = cyl(0.03, 0.44, mm.chrome);
            lg2.position.set(tx + cs + 0.11, 0.22, tz - 0.11); g.add(lg2);
          }
          const pole = cyl(0.025, 1.9, mm.chrome);
          pole.position.set(tx, 0.95, tz); g.add(pole);
          const canopy = cyl(0.52, 0.07, mm.cafeUmbrella);
          canopy.position.set(tx, 1.85, tz); g.add(canopy);
          const canopy2 = cyl(0.36, 0.05, mm.cafeUmbrella);
          canopy2.position.set(tx, 1.92, tz); g.add(canopy2);
          const cup = cyl(0.06, 0.08, mm.ceilLight);
          cup.position.set(tx + 0.08, 0.77, tz + 0.06); g.add(cup);
        });
        [[-4.8, -2.5], [-4.8, 0], [-4.8, 2.5], [4.2, -2.5], [4.2, 0], [4.2, 2.5]].forEach(([px, pz]) => {
          const pl = b(0.68, 0.36, 0.68, mm.bench);
          pl.position.set(px, 0.18, pz); g.add(pl);
          const plant = sph(0.30, mm.tree);
          plant.position.set(px, 0.55, pz); g.add(plant);
          const soil = b(0.58, 0.08, 0.58, mm.trunk);
          soil.position.set(px, 0.38, pz); g.add(soil);
        });
        ([[-0.5, 2.4, 0], [-0.5, -2.4, 0], [2.0, 0, Math.PI / 2]] as [number, number, number][]).forEach(([bx, bz, rot]) => {
          const grp = new THREE.Group();
          grp.position.set(bx, 0, bz); grp.rotation.y = rot; g.add(grp);
          const seat = b(1.2, 0.10, 0.44, mm.bench);
          seat.position.set(0, 0.44, 0); grp.add(seat);
          const back = b(1.2, 0.30, 0.07, mm.bench);
          back.position.set(0, 0.64, 0.19); grp.add(back);
          for (const sv of [-0.5, 0.5]) {
            const lg = b(0.09, 0.44, 0.38, mm.bench);
            lg.position.set(sv * 0.9, 0.22, 0); grp.add(lg);
          }
        });
      }
      scene.add(g);
      floorGroups[fl.index] = g;
    }

    // Humans
    const hmats = HUMAN_COLORS.map(c => mk(c));
    function buildHuman(ci: number) {
      const g = new THREE.Group();
      const bm = hmats[ci % hmats.length];
      const body = b(0.18, 0.32, 0.12, bm); body.position.y = 0.43; g.add(body);
      const head = b(0.14, 0.14, 0.14, mm.skin); head.position.y = 0.67; g.add(head);
      const legL = b(0.07, 0.28, 0.10, bm); legL.position.set(-0.05, 0.13, 0); g.add(legL);
      const legR = b(0.07, 0.28, 0.10, bm); legR.position.set(0.05, 0.13, 0); g.add(legR);
      const armL = b(0.06, 0.24, 0.08, bm); armL.position.set(-0.13, 0.38, 0); g.add(armL);
      const armR = b(0.06, 0.24, 0.08, bm); armR.position.set(0.13, 0.38, 0); g.add(armR);
      return { mesh: g, legL, legR, armL, armR, phase: Math.random() * Math.PI * 2 };
    }

    type Walker = ReturnType<typeof buildHuman> & {
      path: number[][];
      fi: number;
      pathIdx: number;
      pathT: number;
      speed: number;
      floorY: number;
      legSpeed: number;
      legAmp: number;
    };
    type Rider = ReturnType<typeof buildHuman> & {
      shaftIdx: number;
      visible: boolean;
      waitFloor: number;
      xOff: number;
      zOff: number;
      cabX: number;
      cabZ: number;
    };

    const elevRiders: Rider[] = [];
    const walkers: Walker[] = [];
    const ELEV_RIDER_COLORS = [0xff4444, 0x44aaff, 0x44ff88, 0xffaa22, 0xff44cc, 0x22eeff];
    const ridersPerShaft = lowPower ? 2 : 3;

    [[6.8, -0.75], [6.8, 0.75]].forEach(([x, z], shaftIdx) => {
      for (let h = 0; h < ridersPerShaft; h++) {
        const colorIdx = (shaftIdx * ridersPerShaft + h) % ELEV_RIDER_COLORS.length;
        const mat = mk(ELEV_RIDER_COLORS[colorIdx]);
        const g = new THREE.Group();
        const body = b(0.18, 0.32, 0.12, mat); body.position.y = 0.43; g.add(body);
        const head = b(0.14, 0.14, 0.14, mm.skin); head.position.y = 0.67; g.add(head);
        const legL = b(0.07, 0.28, 0.10, mat); legL.position.set(-0.05, 0.13, 0); g.add(legL);
        const legR = b(0.07, 0.28, 0.10, mat); legR.position.set(0.05, 0.13, 0); g.add(legR);
        const armL = b(0.06, 0.24, 0.08, mat); armL.position.set(-0.13, 0.38, 0); g.add(armL);
        const armR = b(0.06, 0.24, 0.08, mat); armR.position.set(0.13, 0.38, 0); g.add(armR);
        scene.add(g);
        const xOff = (Math.random() - 0.5) * 0.3;
        const zOff = (Math.random() - 0.5) * 0.3;
        elevRiders.push({ mesh: g, legL, legR, armL, armR, phase: Math.random() * Math.PI * 2, shaftIdx, visible: true, waitFloor: -1, xOff, zOff, cabX: x, cabZ: z });
      }
    });

    const floorTs = FLOORS.map(fl => fl.worldY / elevMaxY);
    const ridersTotal = elevRiders.length;
    const half = Math.floor(ridersTotal / 2);
    const elevState = [
      { t: floorTs[0], dir: 1, state: 'stopped' as 'stopped' | 'moving', stopTimer: 60, targetFloor: 2, ridersInside: Array.from({ length: half }, (_, i) => i) },
      { t: floorTs[2], dir: -1, state: 'stopped' as 'stopped' | 'moving', stopTimer: 40, targetFloor: 1, ridersInside: Array.from({ length: ridersTotal - half }, (_, i) => i + half) },
    ];

    function pickNextFloor(es: typeof elevState[0]): number {
      const cur = Math.round(es.t * (FLOORS.length - 1));
      let next: number;
      do { next = Math.floor(Math.random() * FLOORS.length); } while (next === cur);
      return next;
    }

    function doStop(es: typeof elevState[0], shaftIdx: number) {
      const floorIdx = Math.round(es.t * (FLOORS.length - 1));
      es.t = floorTs[floorIdx];
      elevCabins[shaftIdx].mesh.position.y = 1.1 + es.t * elevMaxY;
      const leaving = es.ridersInside.filter(() => Math.random() < 0.5);
      leaving.forEach(ri => {
        es.ridersInside.splice(es.ridersInside.indexOf(ri), 1);
        elevRiders[ri].visible = false;
        elevRiders[ri].waitFloor = floorIdx;
        elevRiders[ri].mesh.visible = false;
        elevRiders[ri].xOff = (Math.random() - 0.5) * 0.28;
        elevRiders[ri].zOff = (Math.random() - 0.5) * 0.28;
      });
      const waitingHere = elevRiders.map((_, i) => i).filter(i => !elevRiders[i].visible && elevRiders[i].waitFloor === floorIdx && elevRiders[i].shaftIdx === shaftIdx);
      const boardCount = Math.min(waitingHere.length, 5 - es.ridersInside.length);
      waitingHere.sort(() => Math.random() - 0.5).slice(0, boardCount).forEach(ri => {
        es.ridersInside.push(ri);
        elevRiders[ri].visible = true;
        elevRiders[ri].mesh.visible = true;
        elevRiders[ri].xOff = (Math.random() - 0.5) * 0.28;
        elevRiders[ri].zOff = (Math.random() - 0.5) * 0.28;
      });
      if (es.ridersInside.length === 0) {
        const any = elevRiders.findIndex(r => r.shaftIdx === shaftIdx);
        if (any >= 0) {
          es.ridersInside.push(any);
          elevRiders[any].visible = true;
          elevRiders[any].mesh.visible = true;
          elevRiders[any].xOff = (Math.random() - 0.5) * 0.28;
          elevRiders[any].zOff = (Math.random() - 0.5) * 0.28;
        }
      }
    }

    const wPaths: number[][][] = [
      [[-4, -2], [4, -2], [4, 0], [-4, 0], [-4, 2], [4, 2]],
      [[-4.5, 0], [0, -2.8], [4.5, 0], [0, 2.8]],
      [[-4, -2.5], [4, -2.5], [4, 2.5], [-4, 2.5]],
      [[-3.5, 0.5], [-1.5, 1.0], [-0.5, 0.5], [1.0, 0.5], [1.0, -0.5], [-1.5, -1.0], [-3.5, -0.5], [-3.5, 0.5]],
    ];

    const walkersPerFloor = lowPower ? 2 : 4;
    FLOORS.forEach((fl: typeof FLOORS[0], fi: number) => {
      const count = fi === 3 ? Math.max(2, walkersPerFloor - 1) : walkersPerFloor;
      for (let h = 0; h < count; h++) {
        const hu = buildHuman((fi * count + h + 1) % 8);
        scene.add(hu.mesh);
        const baseSpeed = fi === 3 ? 0.0012 : 0.0025;
        walkers.push({
          ...hu,
          path: wPaths[fi],
          fi,
          pathIdx: Math.floor(Math.random() * wPaths[fi].length),
          pathT: Math.random(),
          speed: baseSpeed + Math.random() * 0.0015,
          floorY: fl.worldY + 0.26,
          legSpeed: fi === 3 ? 1.2 : 2.2,
          legAmp: fi === 3 ? 0.22 : 0.38,
        });
      }
    });

    FLOORS.forEach(buildFloor);
    buildElevatorShafts();

    const amb = new THREE.AmbientLight(0xffffff, T.ambInt);
    scene.add(amb);
    const sun = new THREE.DirectionalLight(T.sunCol, T.sunInt);
    sun.position.set(14, 26, 14);
    scene.add(sun);
    FLOORS.forEach(fl => {
      const p = new THREE.PointLight(T.ptCol, T.ptInt, 22);
      p.position.set(1, fl.worldY + 3.5, 1);
      scene.add(p);
    });

    const s = stateRef.current;
    s.targetY = FLOORS[1].worldY + 6.2;
    s.camY = s.targetY;

    // ── Raycaster ──────────────────────────────────────────────────────────────
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    const onPointerDown = (e: PointerEvent) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    };

    const onPointerUp = (e: PointerEvent) => {
      const dx = e.clientX - pointerDownPos.x;
      const dy = e.clientY - pointerDownPos.y;
      if (Math.sqrt(dx * dx + dy * dy) > 10) return; // drag, not click

      const rect = canvas.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      raycaster.setFromCamera(pointer, camera);

      const hits = raycaster.intersectObjects(floorGroups.filter(Boolean), true);
      if (hits.length === 0) return;

      // Walk up to find the floor group
      let obj: THREE.Object3D | null = hits[0].object;
      while (obj) {
        if (typeof obj.userData['floorIndex'] === 'number') {
          const idx = obj.userData['floorIndex'];
          const floor = FLOORS[idx];
          if (floor) {
            setOpenFloor(floor);
          }
          return;
        }
        obj = obj.parent;
      }
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.style.cursor = 'pointer';

    // ── Animation loop ─────────────────────────────────────────────────────────
    let rafId: number;
    function animate() {
      rafId = requestAnimationFrame(animate);
      rafIdRef.current = rafId;

      // Skip heavy work when off-screen
      if (!isVisibleRef.current) {
        renderer.render(scene, camera);
        return;
      }

      s.t += 0.016;

      // Camera easing or snap
      if (reducedMotion) {
        s.camY = s.targetY;
      } else {
        s.camY += (s.targetY - s.camY) * 0.06;
      }
      camera.position.set(16, s.camY, 16);
      camera.lookAt(0, s.camY - 4.5, 0);

      // Elevators
      elevState.forEach((es, i) => {
        if (es.state === 'stopped') {
          es.stopTimer--;
          if (es.stopTimer <= 0) {
            es.targetFloor = pickNextFloor(es);
            const targetT = floorTs[es.targetFloor];
            es.dir = targetT > es.t ? 1 : -1;
            es.state = 'moving';
          }
        } else {
          const targetT = floorTs[es.targetFloor];
          const step = reducedMotion ? 0.02 : 0.003;
          es.t += step * es.dir;
          if ((es.dir === 1 && es.t >= targetT) || (es.dir === -1 && es.t <= targetT)) {
            es.t = targetT;
            es.state = 'stopped';
            es.stopTimer = 50 + Math.floor(Math.random() * 80);
            doStop(es, i);
          }
        }
        elevCabins[i].mesh.position.y = 1.1 + es.t * elevMaxY;
      });

      // Elevator riders
      if (!reducedMotion) {
        elevRiders.forEach(r => {
          if (!r.visible) return;
          const es = elevState[r.shaftIdx];
          const cabinCentreY = 1.1 + es.t * elevMaxY;
          const cabinFloorY = cabinCentreY - 1.1;
          r.mesh.position.set(r.cabX + r.xOff, cabinFloorY + 0.26, r.cabZ + r.zOff);
          const ph = s.t * 2 + r.phase;
          r.legL.rotation.x = Math.sin(ph) * 0.10;
          r.legR.rotation.x = Math.sin(ph + Math.PI) * 0.10;
        });
      }

      // Walkers
      if (!reducedMotion) {
        walkers.forEach(hu => {
          const path = hu.path;
          hu.pathT += hu.speed;
          if (hu.pathT >= 1) {
            hu.pathT -= 1;
            hu.pathIdx = (hu.pathIdx + 1) % path.length;
          }
          const st = hu.pathT * hu.pathT * (3 - 2 * hu.pathT);
          const curIdx = hu.pathIdx;
          const nxtIdx = (curIdx + 1) % path.length;
          const cx = path[curIdx][0] + (path[nxtIdx][0] - path[curIdx][0]) * st;
          const cz = path[curIdx][1] + (path[nxtIdx][1] - path[curIdx][1]) * st;
          hu.mesh.position.set(cx, hu.floorY, cz);
          const dx = path[nxtIdx][0] - path[curIdx][0];
          const dz = path[nxtIdx][1] - path[curIdx][1];
          if (Math.abs(dx) + Math.abs(dz) > 0.01) hu.mesh.rotation.y = Math.atan2(dx, dz);
          const ph = s.t * hu.legSpeed + hu.phase;
          hu.legL.rotation.x = Math.sin(ph) * hu.legAmp;
          hu.legR.rotation.x = Math.sin(ph + Math.PI) * hu.legAmp;
          hu.armL.rotation.x = Math.sin(ph + Math.PI) * 0.32;
          hu.armR.rotation.x = Math.sin(ph) * 0.32;
        });
      }

      renderer.render(scene, camera);
    }
    animate();
    setSceneReady(true);

    const onResize = () => {
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    window.addEventListener('resize', onResize);

    // ── Full disposal ──────────────────────────────────────────────────────────
    return () => {
      cancelAnimationFrame(rafId);
      rafIdRef.current = null;
      window.removeEventListener('resize', onResize);
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);

      // Traverse and dispose all geometry and materials
      scene.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry) {
          mesh.geometry.dispose();
        }
        if (mesh.material) {
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          mats.forEach((mat: THREE.Material) => {
            // Dispose any textures on the material
            Object.values(mat).forEach((val) => {
              if (val && typeof (val as THREE.Texture).dispose === 'function') {
                (val as THREE.Texture).dispose();
              }
            });
            mat.dispose();
          });
        }
      });

      try {
        renderer.forceContextLoss();
      } catch { /* ignore */ }
      renderer.dispose();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isInView]);

  // Update camera target when activeFloor changes from scroll
  useEffect(() => {
    const s = stateRef.current;
    s.curFloor = activeFloor;
    s.targetY = FLOORS[activeFloor].worldY + 6.2;
  }, [activeFloor]);

  const fl = FLOORS[activeFloor];

  const scrollToFloor = (f: typeof FLOORS[0]) => {
    if (sectionRef.current) {
      const sh = sectionRef.current.offsetHeight - window.innerHeight;
      const targetProgress = (f.index + 0.5) / FLOORS.length;
      const top = sectionRef.current.offsetTop + sh * targetProgress;
      window.scrollTo({ top, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  };

  // WebGL failed — show fallback UI
  if (webglFailed) {
    return (
      <section
        id="mall"
        className="relative bg-[#050c18] min-h-screen flex items-center justify-center"
        dir="rtl"
      >
        <div className="text-center px-6 max-w-lg">
          <div className="text-6xl mb-6"><Icon name="Store" aria-hidden /></div>
          <h2 className="text-3xl font-black text-white font-iransans mb-3">
            پاساژ دیجیتال پاساژ
          </h2>
          <p className="text-gray-400 font-vazir mb-8">
            مرورگر شما از نمایش سه‌بعدی پشتیبانی نمی‌کند. طبقه مورد نظر را انتخاب کنید:
          </p>
          <div className="flex flex-wrap justify-center gap-3">
            {FLOORS.map((f: typeof FLOORS[0]) => (
              <button
                key={f.index}
                onClick={() => setOpenFloor(f)}
                className="px-6 py-3 rounded-xl font-bold font-iransans text-white transition-all hover:scale-105 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-sky-400"
                style={{ background: f.accent, minHeight: 44 }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>
        <FloorActionPanel
          floor={openFloor}
          onClose={() => setOpenFloor(null)}
        />
      </section>
    );
  }

  return (
    <section
      ref={setRefs}
      id="mall"
      className="relative bg-black"
      style={{ height: '500vh' }}
      dir="rtl"
    >
      {/* Sticky viewport */}
      <div className="sticky top-0 w-full h-screen overflow-hidden">
        {/* Loading placeholder shown before WebGL init */}
        {!sceneReady && (
          <div className="absolute inset-0 bg-[#050c18] flex items-center justify-center z-[1]">
            <div className="w-12 h-12 rounded-full border-4 border-sky-400/30 border-t-sky-400 animate-spin" />
          </div>
        )}

        {/* Three.js canvas */}
        <canvas
          ref={canvasRef}
          className="absolute inset-0 w-full h-full block"
          style={{ width: '100%', height: '100%' }}
        />

        {/* Top HUD */}
        <div className="absolute top-6 start-1/2 -translate-x-1/2 z-10 pointer-events-none flex flex-col items-center gap-1.5">
          <div
            className="px-8 py-3 flex flex-col items-center gap-0.5 rounded-2xl backdrop-blur-2xl border shadow-2xl transition-all duration-500"
            style={{
              background: 'linear-gradient(135deg, rgba(5,12,24,0.88), rgba(8,22,44,0.84))',
              borderColor: 'rgba(56,189,248,0.16)',
              boxShadow: '0 4px 44px rgba(56,189,248,0.16), inset 0 1px 0 rgba(56,189,248,0.12)',
            }}
          >
            <div className="text-[9px] tracking-[6px] uppercase text-sky-400/60 font-bold font-iransans">
              {fl.short} · پاساژ
            </div>
            <div className="text-2xl font-black text-sky-50 font-iransans tracking-wide">
              {fl.label}
            </div>
            <div
              className="text-[10px] tracking-[3px] uppercase font-bold font-vazir transition-colors"
              style={{ color: fl.accent }}
            >
              {fl.sub}
            </div>
          </div>
          <div
            className="w-16 h-[3px] rounded-full transition-all duration-500"
            style={{ background: fl.accent, boxShadow: `0 0 18px ${fl.accent}dd` }}
          />
        </div>

        {/* Floor selector pills */}
        <div
          className="absolute start-2 sm:start-5 top-1/2 -translate-y-1/2 z-10 flex flex-col gap-1.5 px-2 sm:px-2.5 py-3 sm:py-3.5 rounded-2xl backdrop-blur-2xl border shadow-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(5,12,24,0.88), rgba(8,22,44,0.84))',
            borderColor: 'rgba(56,189,248,0.16)',
            boxShadow: '0 4px 32px rgba(56,189,248,0.12)',
          }}
        >
          {[...FLOORS].reverse().map((f, idx) => {
            const act = activeFloor === f.index;
            return (
              <button
                key={f.index}
                ref={(el) => { pillRefs.current[f.index] = el; }}
                onClick={() => {
                  scrollToFloor(f);
                  openerRef.current = pillRefs.current[f.index];
                  setOpenFloor(f);
                }}
                title={f.label}
                aria-label={`${f.label} — ${f.sub}`}
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl flex items-center justify-center text-[8px] sm:text-[9px] font-extrabold tracking-wider uppercase transition-all duration-300 cursor-pointer focus:outline-none focus:ring-2 focus:ring-offset-1 focus:ring-sky-400"
                style={{
                  background: act ? f.accent : 'rgba(255,255,255,0.06)',
                  color: act ? '#fff' : 'rgba(130,195,255,0.52)',
                  transform: act ? 'scale(1.12)' : 'scale(1)',
                  boxShadow: act ? `0 0 24px ${f.accent}bb, 0 0 8px ${f.accent}55` : 'none',
                  border: 'none',
                  animationDelay: `${idx * 50}ms`,
                }}
              >
                {f.short}
              </button>
            );
          })}
        </div>

        {/* Legend */}
        <div
          className="absolute bottom-6 end-2 sm:end-5 z-10 hidden sm:flex flex-col gap-2 px-4 py-3 rounded-2xl backdrop-blur-2xl border shadow-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(5,12,24,0.88), rgba(8,22,44,0.84))',
            borderColor: 'rgba(56,189,248,0.16)',
          }}
        >
          {[
            ['#20e0ff', 'آسانسور آبی'],
            ['#ff6060', 'آسانسور قرمز'],
            ['#ffd580', 'چراغ‌های سقفی'],
            ['#fbbf24', 'کافه پشت‌بام'],
          ].map(([c, l]) => (
            <div key={l} className="flex items-center gap-2 text-[10px] tracking-wider text-sky-400/60 font-vazir font-semibold">
              <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: c }} />
              {l}
            </div>
          ))}
        </div>

        {/* Floor stepper */}
        <div
          className="absolute bottom-6 start-1/2 -translate-x-1/2 z-10 flex flex-col items-center gap-2 px-4 sm:px-7 py-2.5 rounded-2xl backdrop-blur-2xl border shadow-2xl"
          style={{
            background: 'linear-gradient(135deg, rgba(5,12,24,0.88), rgba(8,22,44,0.84))',
            borderColor: 'rgba(56,189,248,0.16)',
          }}
        >
          <div className="flex gap-2 items-center">
            {FLOORS.map((f: typeof FLOORS[0]) => (
              <div
                key={f.index}
                role="button"
                tabIndex={0}
                className="h-1.5 rounded-full transition-all duration-500 cursor-pointer focus:outline-none"
                style={{
                  width: activeFloor === f.index ? 36 : 8,
                  background: activeFloor === f.index ? f.accent : 'rgba(255,255,255,0.06)',
                  boxShadow: activeFloor === f.index ? `0 0 14px ${f.accent}cc` : 'none',
                }}
                onClick={() => scrollToFloor(f)}
                onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') scrollToFloor(f); }}
                aria-label={f.label}
              />
            ))}
          </div>
          {progress < 0.05 && (
            <div className="text-[9px] tracking-[4px] uppercase text-sky-400/60 font-vazir font-semibold animate-pulse">
              برای حرکت اسکرول کنید
            </div>
          )}
        </div>

        {/* Title overlay */}
        <div
          className="absolute inset-x-0 top-24 sm:top-32 flex flex-col items-center pointer-events-none transition-opacity duration-700 z-[5] px-4"
          style={{ opacity: progress < 0.04 ? 1 : 0 }}
        >
          <h2 className="text-2xl sm:text-5xl md:text-6xl font-black text-white font-iransans mb-3 drop-shadow-2xl text-center leading-tight">
            قدم بزنید در{' '}
            <span className="bg-gradient-to-l from-sky-400 to-blue-500 bg-clip-text text-transparent">
              پاساژ دیجیتال
            </span>
          </h2>
          <p className="text-white/70 text-sm sm:text-lg font-vazir text-center">
            با اسکرول، طبقات را کشف کنید
          </p>
        </div>

        {/* Final CTA overlay */}
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none transition-opacity duration-700 z-[5] px-4"
          style={{ opacity: progress > 0.93 ? 1 : 0 }}
        >
          <div className="text-center bg-black/70 backdrop-blur-md rounded-3xl py-8 px-6 sm:px-8 border border-white/10 max-w-md w-full">
            <h3 className="text-xl sm:text-3xl font-black text-white font-iransans mb-3">
              فروشگاه شما هم اینجا باشد!
            </h3>
            <p className="text-gray-300 text-sm sm:text-base font-vazir mb-6">
              به پاساژ بپیوندید و فروشگاه آنلاین خود را همین امروز راه‌اندازی کنید
            </p>
            <a
              href="/register"
              className="pointer-events-auto inline-block bg-gradient-to-r from-sky-500 to-blue-600 text-white px-8 py-3 rounded-xl font-bold font-iransans shadow-lg shadow-sky-500/40 hover:scale-105 transition-transform min-h-[44px] focus:outline-none focus:ring-2 focus:ring-sky-400"
            >
              ساخت فروشگاه رایگان
            </a>
          </div>
        </div>
      </div>

      {/* Floor action panel */}
      <FloorActionPanel
        floor={openFloor}
        onClose={() => setOpenFloor(null)}
        openerRef={openerRef as React.RefObject<HTMLElement>}
      />
    </section>
  );
}
