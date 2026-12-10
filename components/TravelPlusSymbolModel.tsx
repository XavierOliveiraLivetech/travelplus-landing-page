"use client";

import { useEffect, useMemo } from "react";
import {
  Box3,
  BufferGeometry,
  DoubleSide,
  ExtrudeGeometry,
  Float32BufferAttribute,
  MeshStandardMaterial,
} from "three";
import { SVGLoader } from "three/examples/jsm/loaders/SVGLoader.js";

/** TravelPlus symbol (the "plane" mark), as drawn in the brand SVG. */
const SYMBOL_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="171 597 504 276">
<path fill="#965123" d="M513.572,710.633c-61.748,7.259-87.846,9.112-149.536,26.266-14.423-26.751-41.766-75.573-42.604-76.411h42.151l70.769,51.112,79.22-.968Z"/>
<path fill="#d87225" d="M672.411,709.572c0,29.311-23.728,53.084-53.038,53.084h-58.249l-12.841,61.134c-6.002,28.705-34.149,47.083-62.808,41.035l-6.374-1.349,21.169-100.819h-18.424c-178.188,4.421-298.081,64.064-308.782,69.601,8.7-5.63,89.754-54.632,192.518-90.583,39.852-13.942,135.432-30.241,145.621-30.986l13.492-64.296c6.002-28.706,34.149-47.037,62.808-41.035l6.374,1.349-21.587,102.865h100.12Z"/>
</svg>`;

/** SVG units → scene units: the mark is ~1.45 wide, like the old airliner. */
const SCALE = 0.0029;

/** Extrusion of the flat mark (wings, fins), in SVG units. */
const DEPTH = 28;
const BEVEL_THICKNESS = 5;

/**
 * Fuselage: the horizontal bar of the mark is wrapped in a round body so the
 * plane reads as a cylinder, not a flat cut-out. Its side view follows the
 * logo's bar, grown by NOSE_MARGIN so the extruded slab stays hidden inside:
 * flat on top, and at the front the logo's big quarter-circle underside
 * (centre 619.37, 709.57; radius 53.04) rising to a point at the top corner,
 * so the nose has the same shape as the brand mark.
 */
const BAR_TOP_Y = 709.572;
const NOSE_ARC_CX = 619.373;
const NOSE_ARC_R = 53.039;
const NOSE_MARGIN = 4;
const BODY_COLOR = "#d87225";

/** Body cross-section centre and radius, where the nose starts. */
const BODY_AXIS_Y = BAR_TOP_Y + NOSE_ARC_R / 2;
const BODY_RADIUS = NOSE_ARC_R / 2 + NOSE_MARGIN;

/** Tail cone: from its tip (radius 0) to the start of the full-width body. */
const TAIL_TIP_X = 425;
const TAIL_ROOT_X = 545;

/** One cross-section of the body: position along SVG x, centre y, radius. */
type BodyRing = { x: number; cy: number; r: number };

/** Side profile of the fuselage, tail tip to nose tip. */
function fuselageProfile() {
  const rings: BodyRing[] = [];
  // Tail cone: one smooth curve (no kinks) from a fine point at the tail to
  // the full radius, like an airliner's tapered tail section.
  const tailSteps = 24;
  for (let i = 0; i <= tailSteps; i += 1) {
    const s = i / tailSteps; // 0 = tip, 1 = root
    rings.push({
      x: TAIL_TIP_X + (TAIL_ROOT_X - TAIL_TIP_X) * s,
      cy: BODY_AXIS_Y,
      r: BODY_RADIUS * Math.pow(1 - Math.pow(1 - s, 1.9), 0.62),
    });
  }
  // Nose: the logo's front. The underside follows the quarter circle up to
  // the top corner; the top stays flat, so the tip is a point at the top.
  const noseSteps = 40;
  const arcR = NOSE_ARC_R + NOSE_MARGIN;
  for (let i = 0; i <= noseSteps; i += 1) {
    const angle = (i / noseSteps) * (Math.PI / 2);
    const top = BAR_TOP_Y - NOSE_MARGIN * Math.cos(angle);
    const bottom = BAR_TOP_Y + arcR * Math.cos(angle);
    rings.push({
      x: NOSE_ARC_CX + arcR * Math.sin(angle),
      cy: (top + bottom) / 2,
      r: (bottom - top) / 2,
    });
  }
  return rings;
}

const FUSELAGE_PROFILE = fuselageProfile();

function buildFuselage() {
  const segments = 48;
  const positions: number[] = [];
  for (const { x, cy, r } of FUSELAGE_PROFILE) {
    for (let j = 0; j < segments; j += 1) {
      const phi = (j / segments) * Math.PI * 2;
      positions.push(x, cy + r * Math.cos(phi), DEPTH / 2 + r * Math.sin(phi));
    }
  }
  const indices: number[] = [];
  for (let i = 0; i < FUSELAGE_PROFILE.length - 1; i += 1) {
    for (let j = 0; j < segments; j += 1) {
      const a = i * segments + j;
      const b = i * segments + ((j + 1) % segments);
      const c = a + segments;
      const d = b + segments;
      // Counter-clockwise from outside, so the normals face out.
      indices.push(a, b, c, b, d, c);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const material = new MeshStandardMaterial({
    color: BODY_COLOR,
    roughness: 0.38,
    metalness: 0.2,
    side: DoubleSide,
  });
  return { geometry, material };
}

/** Body cross-section at SVG x, or null outside the body. */
function fuselageAt(x: number): { cy: number; r: number } | null {
  const rings = FUSELAGE_PROFILE;
  if (x <= rings[0].x || x >= rings[rings.length - 1].x) return null;
  for (let i = 1; i < rings.length; i += 1) {
    const a = rings[i - 1];
    const b = rings[i];
    if (x <= b.x) {
      const t = b.x > a.x ? (x - a.x) / (b.x - a.x) : 0;
      return { cy: a.cy + (b.cy - a.cy) * t, r: a.r + (b.r - a.r) * t };
    }
  }
  return null;
}

/**
 * Wing / fin thickness. Like a real airliner, the flying surfaces are much
 * thinner than the fuselage: they leave the body at a slim root and thin
 * out to a sharp edge at the tips. Inside the body they stay at the root
 * thickness, so nothing pokes through the round fuselage or its tail cone.
 */
/** Half-thickness at the wing root, in SVG units. */
const ROOT_HALF_THICKNESS = 9;
/** Distance from the body surface over which the surfaces thin out. */
const TAPER_LENGTH = 95;
/** Share of the root thickness left at the very tips. */
const TIP_THICKNESS = 0.2;

/** Distance from (x, y) to the fuselage surface; 0 when inside it. */
function distanceOutsideBody(x: number, y: number) {
  const body = fuselageAt(x);
  if (body) return Math.max(0, Math.abs(y - body.cy) - body.r);
  const dy = Math.abs(y - BODY_AXIS_Y);
  // Behind the tail tip: distance to the tip point.
  const tipX = FUSELAGE_PROFILE[0].x;
  return x < tipX ? Math.hypot(tipX - x, dy) : dy;
}

/**
 * Half-depth of the round body at (x, y), in SVG units; 0 outside it. Used
 * to keep the slab inside the body where it narrows towards the nose tip.
 */
function bodyHalfDepthAt(x: number, y: number) {
  const body = fuselageAt(x);
  if (!body || body.r <= 0) return 0;
  const k = Math.abs(y - body.cy) / body.r;
  return k >= 1 ? 0 : body.r * Math.sqrt(1 - k * k);
}

function taperTowardsTips(geometry: BufferGeometry) {
  const position = geometry.getAttribute("position");
  const midZ = DEPTH / 2;
  const fullHalf = DEPTH / 2 + BEVEL_THICKNESS;
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const outside = distanceOutsideBody(x, y);
    const t = Math.min(1, outside / TAPER_LENGTH);
    // Ease-out: thins quickly off the body, then runs out to a fine edge.
    const eased = 1 - (1 - t) * (1 - t);
    let half = ROOT_HALF_THICKNESS * (1 - (1 - TIP_THICKNESS) * eased);
    // Near the pointed nose the body is thinner than the slab: stay inside.
    if (outside === 0 && x > NOSE_ARC_CX) {
      half = Math.min(half, Math.max(0.5, bodyHalfDepthAt(x, y) * 0.8));
    }
    position.setZ(i, midZ + (position.getZ(i) - midZ) * (half / fullHalf));
  }
  position.needsUpdate = true;
  geometry.computeVertexNormals();
}

function buildSymbol() {
  const data = new SVGLoader().parse(SYMBOL_SVG);
  const parts: {
    geometry: BufferGeometry;
    material: MeshStandardMaterial;
  }[] = [];
  for (const path of data.paths) {
    const material = new MeshStandardMaterial({
      color: path.color,
      roughness: 0.4,
      metalness: 0.2,
      side: DoubleSide,
    });
    for (const shape of SVGLoader.createShapes(path)) {
      const geometry = new ExtrudeGeometry(shape, {
        depth: DEPTH,
        bevelEnabled: true,
        bevelThickness: BEVEL_THICKNESS,
        bevelSize: 3,
        bevelSegments: 4,
        curveSegments: 24,
      });
      taperTowardsTips(geometry);
      parts.push({ geometry, material });
    }
  }
  // Centre the mark on the origin so it spins / tilts around its middle.
  // Measured on the flat mark only, so the fuselage keeps the same pivot.
  const box = new Box3();
  for (const { geometry } of parts) {
    geometry.computeBoundingBox();
    if (geometry.boundingBox) box.union(geometry.boundingBox);
  }
  parts.push(buildFuselage());
  const cx = (box.min.x + box.max.x) / 2;
  const cy = (box.min.y + box.max.y) / 2;
  const cz = (box.min.z + box.max.z) / 2;
  for (const { geometry } of parts) geometry.translate(-cx, -cy, -cz);
  return parts;
}

/**
 * Extruded TravelPlus symbol. Same frame as the old airliner model: the
 * front of the mark points along local -Z, up is +Y, and the flat face
 * looks along ±X (sideways), so it can be swapped in as-is.
 */
export function TravelPlusSymbolModel() {
  const parts = useMemo(() => buildSymbol(), []);

  useEffect(
    () => () => {
      const materials = new Set<MeshStandardMaterial>();
      for (const { geometry, material } of parts) {
        geometry.dispose();
        materials.add(material);
      }
      materials.forEach((material) => material.dispose());
    },
    [parts],
  );

  return (
    // SVG y points down: flip it. Then turn the mark's front (+X) to -Z.
    <group rotation={[0, Math.PI / 2, 0]}>
      <group scale={[SCALE, -SCALE, SCALE]}>
        {parts.map(({ geometry, material }, i) => (
          <mesh key={i} geometry={geometry} material={material} />
        ))}
      </group>
    </group>
  );
}
