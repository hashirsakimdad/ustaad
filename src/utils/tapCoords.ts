import type { FocusPoint } from '../types/ustaad';

export interface ElementRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface ZoomTransform {
  scale: number;
  translateXPct: number;
  translateYPct: number;
}

export interface RenderedImageBox {
  offsetX: number;
  offsetY: number;
  renderW: number;
  renderH: number;
}

/**
 * Computes the actual drawn image rect inside an `object-contain` <img> element
 * of size (boxW, boxH) for natural image dimensions (naturalW, naturalH).
 */
export function getContainedImageBox(
  boxW: number,
  boxH: number,
  naturalW: number,
  naturalH: number
): RenderedImageBox {
  if (boxW <= 0 || boxH <= 0 || naturalW <= 0 || naturalH <= 0) {
    return { offsetX: 0, offsetY: 0, renderW: boxW, renderH: boxH };
  }

  const imgRatio = naturalW / naturalH;
  const boxRatio = boxW / boxH;

  if (imgRatio > boxRatio) {
    const renderW = boxW;
    const renderH = boxW / imgRatio;
    return {
      offsetX: 0,
      offsetY: (boxH - renderH) / 2,
      renderW,
      renderH,
    };
  }

  const renderH = boxH;
  const renderW = boxH * imgRatio;
  return {
    offsetX: (boxW - renderW) / 2,
    offsetY: 0,
    renderW,
    renderH,
  };
}

/**
 * Maps a client tap (clientX, clientY) to normalized [0..1000] image coordinates,
 * accurately handling non-square aspect ratios, `object-contain` letterboxing,
 * and optional CSS zoom (`transform: scale(S) translate(tx%, ty%)` from center).
 *
 * When `zoom` is omitted and `elementRect` comes directly from `img.getBoundingClientRect()`,
 * the browser's post-transform rect is used directly.
 */
export function mapTapToNormalized(params: {
  clientX: number;
  clientY: number;
  elementRect: ElementRect;
  naturalWidth: number;
  naturalHeight: number;
  zoom?: ZoomTransform;
}): FocusPoint | null {
  const { clientX, clientY, elementRect, naturalWidth, naturalHeight, zoom } = params;
  const { left, top, width, height } = elementRect;
  if (width <= 0 || height <= 0 || naturalWidth <= 0 || naturalHeight <= 0) {
    return null;
  }

  let localX: number;
  let localY: number;

  if (zoom && (zoom.scale !== 1 || zoom.translateXPct !== 0 || zoom.translateYPct !== 0)) {
    const cx = width / 2;
    const cy = height / 2;
    const screenCx = left + cx;
    const screenCy = top + cy;
    // Inverse of: scale(S) translate(tx%, ty%) around transform-origin: 50% 50%
    localX = cx + (clientX - screenCx) / zoom.scale - (zoom.translateXPct / 100) * width;
    localY = cy + (clientY - screenCy) / zoom.scale - (zoom.translateYPct / 100) * height;
  } else {
    localX = clientX - left;
    localY = clientY - top;
  }

  const contained = getContainedImageBox(width, height, naturalWidth, naturalHeight);
  const relX = (localX - contained.offsetX) / contained.renderW;
  const relY = (localY - contained.offsetY) / contained.renderH;

  // Ignore taps clearly inside the black letterbox bars
  if (relX < -0.02 || relX > 1.02 || relY < -0.02 || relY > 1.02) {
    return null;
  }

  return {
    x: Math.max(0, Math.min(1000, Math.round(relX * 1000))),
    y: Math.max(0, Math.min(1000, Math.round(relY * 1000))),
  };
}
