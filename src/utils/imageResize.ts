/**
 * Resizes a user-selected image file in the browser before upload.
 * - Longest side capped at 1024px (preserves aspect ratio, never upscales)
 * - JPEG quality 0.8
 * - Honors EXIF orientation via createImageBitmap({ imageOrientation: 'from-image' })
 *   with a standard <img> fallback.
 */
const MAX_DIMENSION = 1024;
const JPEG_QUALITY = 0.8;

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('Could not read the selected photo.'));
      }
    };
    reader.onerror = () => reject(new Error('Could not read the selected photo.'));
    reader.readAsDataURL(file);
  });
}

function getScaledDimensions(width: number, height: number): { width: number; height: number } {
  if (width <= MAX_DIMENSION && height <= MAX_DIMENSION) {
    return { width, height };
  }
  if (width >= height) {
    return {
      width: MAX_DIMENSION,
      height: Math.max(1, Math.round((height / width) * MAX_DIMENSION)),
    };
  }
  return {
    width: Math.max(1, Math.round((width / height) * MAX_DIMENSION)),
    height: MAX_DIMENSION,
  };
}

function loadHtmlImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode the selected photo.'));
    img.src = src;
  });
}

export async function preparePhotoForUpload(
  file: File
): Promise<{ dataUrl: string; mimeType: string }> {
  // Prefer createImageBitmap with explicit EXIF rotation handling.
  if (typeof window !== 'undefined' && typeof window.createImageBitmap === 'function') {
    try {
      const bitmap = await window.createImageBitmap(file, {
        imageOrientation: 'from-image',
      });
      try {
        const target = getScaledDimensions(bitmap.width, bitmap.height);
        const canvas = document.createElement('canvas');
        canvas.width = target.width;
        canvas.height = target.height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          throw new Error('Canvas unavailable');
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, target.width, target.height);
        ctx.drawImage(bitmap, 0, 0, target.width, target.height);
        const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
        return { dataUrl, mimeType: 'image/jpeg' };
      } finally {
        bitmap.close();
      }
    } catch {
      // Fall through to HTMLImageElement decoding path.
    }
  }

  // Fallback path (modern browsers automatically apply EXIF orientation on <img>)
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(objectUrl);
    const target = getScaledDimensions(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement('canvas');
    canvas.width = target.width;
    canvas.height = target.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      const raw = await readFileAsDataUrl(file);
      return { dataUrl: raw, mimeType: file.type || 'image/jpeg' };
    }
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, target.width, target.height);
    ctx.drawImage(img, 0, 0, target.width, target.height);
    const dataUrl = canvas.toDataURL('image/jpeg', JPEG_QUALITY);
    return { dataUrl, mimeType: 'image/jpeg' };
  } catch {
    const raw = await readFileAsDataUrl(file);
    return { dataUrl: raw, mimeType: file.type || 'image/jpeg' };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}
