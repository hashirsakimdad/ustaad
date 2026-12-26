import type { Box2D } from '../types/ustaad';

export interface CircleGeometry {
  vw: number;
  vh: number;
  cx: number;
  cy: number;
  radius: number;
  path: string;
}

/**
 * Generates an organic, slightly uneven hand-drawn SVG circle path that
 * overlaps itself slightly at the end, using Catmull-Rom to cubic Bezier curves.
 */
export function buildHandDrawnCirclePath(cx: number, cy: number, radius: number): string {
  const numSegments = 16;
  const startAngle = -Math.PI * 0.62;
  const sweepAngle = Math.PI * 2.18;
  const wobbles = [
    1.0, 1.04, 0.98, 0.95, 1.03, 1.06, 0.99, 0.94,
    0.97, 1.05, 1.02, 0.96, 1.01, 1.04, 0.97, 0.95,
    1.03, 1.07,
  ];

  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= numSegments + 1; i++) {
    const t = i / numSegments;
    const angle = startAngle + t * sweepAngle;
    const wobble = wobbles[i % wobbles.length];
    const tailDrift = i >= numSegments ? (i - numSegments + 1) * radius * 0.045 : 0;
    const r = radius * wobble + tailDrift;
    pts.push({
      x: cx + Math.cos(angle) * r,
      y: cy + Math.sin(angle) * r,
    });
  }

  let d = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[Math.max(0, i - 1)];
    const p1 = pts[i];
    const p2 = pts[i + 1];
    const p3 = pts[Math.min(pts.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = p1.y + (p2.y - p0.y) / 6;
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = p2.y - (p3.y - p1.y) / 6;

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

/**
 * Computes normalized circle geometry (longest image side = 1000 units),
 * using 1.7x the longer half of the box and clamping inside image bounds.
 */
export function computeCircleGeometry(
  box: Box2D,
  naturalWidth: number,
  naturalHeight: number
): CircleGeometry {
  const maxDim = Math.max(naturalWidth, naturalHeight, 1);
  const vw = (naturalWidth / maxDim) * 1000;
  const vh = (naturalHeight / maxDim) * 1000;

  const [ymin, xmin, ymax, xmax] = box;
  const bx1 = (xmin / 1000) * vw;
  const bx2 = (xmax / 1000) * vw;
  const by1 = (ymin / 1000) * vh;
  const by2 = (ymax / 1000) * vh;

  const rawCx = (bx1 + bx2) / 2;
  const rawCy = (by1 + by2) / 2;
  const longerHalf = Math.max(bx2 - bx1, by2 - by1) / 2;

  const strokeHalf = 19;
  const wobbleFactor = 1.16;
  const maxFitRadius = Math.max(
    36,
    (Math.min(vw, vh) / 2 - strokeHalf - 4) / wobbleFactor
  );
  const radius = Math.min(Math.max(40, longerHalf * 1.7), maxFitRadius);
  const safeExtent = radius * wobbleFactor + strokeHalf + 4;

  const cx =
    safeExtent * 2 < vw ? Math.max(safeExtent, Math.min(vw - safeExtent, rawCx)) : vw / 2;
  const cy =
    safeExtent * 2 < vh ? Math.max(safeExtent, Math.min(vh - safeExtent, rawCy)) : vh / 2;

  return {
    vw,
    vh,
    cx,
    cy,
    radius,
    path: buildHandDrawnCirclePath(cx, cy, radius),
  };
}
