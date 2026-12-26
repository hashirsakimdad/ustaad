import React, { useMemo, useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { Box2D, FocusPoint } from '../types/ustaad';
import { computeCircleGeometry } from '../utils/circlePath';
import { mapTapToNormalized, type ZoomTransform } from '../utils/tapCoords';

interface AnnotatedPhotoProps {
  imageUrl: string;
  alt: string;
  box: Box2D | null;
  labelUr?: string | null;
  showBox?: boolean;
  zoomed?: boolean;
  fullBleed?: boolean;
  maxHeightClass?: string;
  pickMode?: boolean;
  pickedPoint?: FocusPoint | null;
  onPickPoint?: (point: FocusPoint) => void;
}

export function AnnotatedPhoto({
  imageUrl,
  alt,
  box,
  labelUr,
  showBox = true,
  zoomed = false,
  fullBleed = false,
  maxHeightClass = 'max-h-[460px]',
  pickMode = false,
  pickedPoint = null,
  onPickPoint,
}: AnnotatedPhotoProps) {
  const [imageFailed, setImageFailed] = useState(false);
  const [dims, setDims] = useState<{ w: number; h: number }>({ w: 1000, h: 1000 });
  const imgRef = useRef<HTMLImageElement | null>(null);

  const geometry = useMemo(() => {
    if (!box) return null;
    return computeCircleGeometry(box, dims.w, dims.h);
  }, [box, dims]);

  const zoomState: ZoomTransform = useMemo(() => {
    if (!zoomed || !box) {
      return { scale: 1, translateXPct: 0, translateYPct: 0 };
    }
    const scale = 2.0;
    const centerXPct = (box[1] + box[3]) / 20;
    const centerYPct = (box[0] + box[2]) / 20;
    const rawShiftX = 50 - centerXPct;
    const rawShiftY = 50 - centerYPct;
    const maxShift = ((scale - 1) / (2 * scale)) * 100;
    return {
      scale,
      translateXPct: Math.max(-maxShift, Math.min(maxShift, rawShiftX)),
      translateYPct: Math.max(-maxShift, Math.min(maxShift, rawShiftY)),
    };
  }, [zoomed, box]);

  const zoomTransform = `scale(${zoomState.scale}) translate(${zoomState.translateXPct}%, ${zoomState.translateYPct}%)`;

  const handleImageClick = (e: React.MouseEvent<HTMLImageElement>) => {
    if (!pickMode || !onPickPoint) return;
    const img = imgRef.current;
    if (!img) return;
    const rect = img.getBoundingClientRect();
    const nw = img.naturalWidth || dims.w;
    const nh = img.naturalHeight || dims.h;

    // img.getBoundingClientRect() already reflects CSS scale() and translate()
    const mapped = mapTapToNormalized({
      clientX: e.clientX,
      clientY: e.clientY,
      elementRect: {
        left: rect.left,
        top: rect.top,
        width: rect.width,
        height: rect.height,
      },
      naturalWidth: nw,
      naturalHeight: nh,
    });
    if (mapped) {
      onPickPoint(mapped);
    }
  };

  return (
    <div
      className={`w-full min-w-0 bg-[#17211C] overflow-hidden ${
        fullBleed ? 'border-b-[4px] border-[#17211C]' : 'sign-panel'
      }`}
    >
      <div className="relative w-full bg-[#17211C] flex items-center justify-center overflow-hidden">
        {imageFailed ? (
          <div className="py-14 px-4 text-center text-[#FBF5E6] flex flex-col items-center gap-2" dir="rtl" lang="ur">
            <ImageOff className="w-9 h-9 text-[#F6B81A]" aria-hidden="true" />
            <p className="font-urdu text-[16px] font-bold">تصویر نہیں کھل سکی</p>
          </div>
        ) : (
          <div
            className="relative inline-block max-w-full transition-transform duration-200 ease-out will-change-transform"
            style={{ transform: zoomTransform }}
          >
            <img
              ref={imgRef}
              key={imageUrl}
              src={imageUrl}
              alt={alt}
              referrerPolicy="no-referrer"
              onClick={handleImageClick}
              onLoad={(e) => {
                const img = e.currentTarget;
                if (img.naturalWidth > 0 && img.naturalHeight > 0) {
                  setDims({ w: img.naturalWidth, h: img.naturalHeight });
                }
              }}
              onError={() => setImageFailed(true)}
              className={`block max-w-full ${maxHeightClass} w-auto h-auto object-contain select-none mx-auto ${
                pickMode ? 'cursor-crosshair' : ''
              }`}
            />

            {showBox && !pickMode && geometry && (
              <svg
                key={`${imageUrl}-${box?.join('-')}`}
                viewBox={`0 0 ${geometry.vw.toFixed(1)} ${geometry.vh.toFixed(1)}`}
                role="img"
                aria-label={labelUr || 'نشان زدہ حصہ'}
                className="absolute inset-0 w-full h-full pointer-events-none overflow-hidden"
              >
                <path
                  d={geometry.path}
                  pathLength={1}
                  fill="none"
                  stroke="#17211C"
                  strokeWidth={38}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-draw-circle"
                />
                <path
                  d={geometry.path}
                  pathLength={1}
                  fill="none"
                  stroke="#F6B81A"
                  strokeWidth={22}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="animate-draw-circle"
                />
              </svg>
            )}

            {pickedPoint && (
              <span
                aria-hidden="true"
                style={{
                  left: `${pickedPoint.x / 10}%`,
                  top: `${pickedPoint.y / 10}%`,
                }}
                className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-[#F6B81A] border-[4px] border-[#17211C] pointer-events-none shadow-[0_3px_0_#17211C]"
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
