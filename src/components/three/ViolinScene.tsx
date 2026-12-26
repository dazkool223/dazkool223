"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { tryCreateRenderer, readThemeColors } from "@/lib/three-utils";
import { buildViolin, VIOLIN_BOTTOM, VIOLIN_TOP } from "./violin";

const FOV = 30;
// breathing room around the instrument, as a share of its size
const MARGIN = 1.1;
const HALF_HEIGHT = ((VIOLIN_TOP - VIOLIN_BOTTOM) / 2) * MARGIN;
const HALF_WIDTH = 1.05 * MARGIN;

/** Distance at which the whole violin fits, whatever the frame's shape. */
function fitDistance(aspect: number) {
  const tan = Math.tan(THREE.MathUtils.degToRad(FOV / 2));
  // + the half-width, because the body swings that far towards the camera
  return Math.max(HALF_HEIGHT / tan, HALF_WIDTH / (tan * aspect)) + HALF_WIDTH;
}

/**
 * A violin built in code, to real proportions - no model file. Drag to rotate; it keeps spinning gently when left alone. Falls
 * back to the sketchbook drawing when WebGL isn't available.
 */
export default function ViolinScene() {
  const mountRef = useRef<HTMLDivElement>(null);
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const renderer = tryCreateRenderer();
    if (!renderer) {
      setFallback(true);
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const colors = readThemeColors();

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    // out of flow, so its pixel width can never stop the frame shrinking
    renderer.domElement.style.position = "absolute";
    mount.appendChild(renderer.domElement);

    const { violin: model, setColors } = buildViolin(colors.accent, colors.ink);
    // turn about the middle of the instrument, not the middle of its body
    model.position.y = -(VIOLIN_TOP + VIOLIN_BOTTOM) / 2;
    const violin = new THREE.Group();
    violin.add(model);
    violin.rotation.y = -0.5;
    scene.add(violin);

    // lights stay put while the violin turns, so the varnish catches them
    scene.add(new THREE.HemisphereLight(0xfff1dd, 0x2a1a10, 1.5));
    const key = new THREE.DirectionalLight(0xfff0dc, 2.6);
    key.position.set(-3, 4, 6);
    const rim = new THREE.DirectionalLight(colors.accent, 1.8);
    rim.position.set(5, 1, -2);
    scene.add(key, rim);

    // recolor when the console switches themes
    const onTheme = () => {
      const next = readThemeColors();
      setColors(next.accent, next.ink);
      rim.color.set(next.accent);
    };
    window.addEventListener("workshop:theme", onTheme);

    // drag-to-rotate with inertia; gentle auto-spin when idle
    let dragging = false;
    let lastX = 0;
    let lastY = 0;
    let velY = 0;
    let tiltTarget = 0;

    const down = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
      lastY = e.clientY;
      mount.style.cursor = "grabbing";
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      velY = (e.clientX - lastX) * 0.006;
      tiltTarget = THREE.MathUtils.clamp(
        tiltTarget + (e.clientY - lastY) * 0.003,
        -0.5,
        0.5
      );
      lastX = e.clientX;
      lastY = e.clientY;
    };
    const up = () => {
      dragging = false;
      mount.style.cursor = "grab";
    };

    mount.style.cursor = "grab";
    mount.addEventListener("pointerdown", down);
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    // touch: the browser takes the pointer over when the page scrolls
    window.addEventListener("pointercancel", up);

    const onResize = () => {
      if (!mount.clientWidth || !mount.clientHeight) return;
      camera.aspect = mount.clientWidth / mount.clientHeight;
      camera.position.z = fitDistance(camera.aspect);
      camera.updateProjectionMatrix();
      renderer.setSize(mount.clientWidth, mount.clientHeight);
    };
    onResize();
    const ro = new ResizeObserver(onResize);
    ro.observe(mount);

    // reduced motion: no idle spin, but dragging still works
    const idleSpin = reduced ? 0 : 0.004;
    const render = () => {
      violin.rotation.y += velY + (dragging ? 0 : idleSpin);
      velY *= 0.94;
      if (!dragging) tiltTarget *= 0.97;
      violin.rotation.x += (tiltTarget - violin.rotation.x) * 0.08;
      renderer.render(scene, camera);
    };

    renderer.setAnimationLoop(render);

    return () => {
      renderer.setAnimationLoop(null);
      ro.disconnect();
      window.removeEventListener("workshop:theme", onTheme);
      mount.removeEventListener("pointerdown", down);
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("pointercancel", up);
      violin.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.Line) {
          obj.geometry.dispose();
          (obj.material as THREE.Material).dispose();
        }
      });
      renderer.dispose();
      mount.removeChild(renderer.domElement);
    };
  }, []);

  if (fallback) {
    return (
      <img
        src="/art/sketch-02.svg"
        alt="pencil sketch of a violin"
        className="h-full w-full object-cover"
      />
    );
  }

  // pan-y keeps vertical page scrolling alive on touch screens
  return (
    <div
      ref={mountRef}
      aria-hidden
      className="relative h-full w-full overflow-hidden [touch-action:pan-y]"
    />
  );
}
