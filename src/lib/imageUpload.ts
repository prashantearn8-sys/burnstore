const MAX_DATA_URL_LENGTH = 220000;

function loadImageElement(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Could not read this image file. Try a JPG, PNG, or WebP photo.'));
    };
    img.src = objectUrl;
  });
}

function encodeCanvas(
  canvas: HTMLCanvasElement,
  mimeType: 'image/webp' | 'image/jpeg',
  quality: number,
): string {
  const result = canvas.toDataURL(mimeType, quality);
  // Browsers without WebP encoder fall back to image/png; switch to JPEG if so.
  if (mimeType === 'image/webp' && !result.startsWith('data:image/webp')) {
    return canvas.toDataURL('image/jpeg', quality);
  }
  return result;
}

export async function compressImageFile(file: File): Promise<string> {
  if (file.type && !file.type.startsWith('image/')) {
    throw new Error('Please choose an image file (JPG, PNG, or WebP).');
  }

  const img = await loadImageElement(file);
  const srcWidth = img.naturalWidth || img.width;
  const srcHeight = img.naturalHeight || img.height;
  if (!srcWidth || !srcHeight) {
    throw new Error('Invalid image dimensions.');
  }

  const dimensions = [840, 640, 480];
  const qualities = [0.82, 0.68, 0.54, 0.42];

  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Canvas is unavailable in this browser.');
  }

  for (const maxSide of dimensions) {
    const scale = Math.min(1, maxSide / Math.max(srcWidth, srcHeight));
    const width = Math.max(1, Math.round(srcWidth * scale));
    const height = Math.max(1, Math.round(srcHeight * scale));
    canvas.width = width;
    canvas.height = height;
    ctx.clearRect(0, 0, width, height);
    ctx.drawImage(img, 0, 0, width, height);

    for (const quality of qualities) {
      const webpUrl = encodeCanvas(canvas, 'image/webp', quality);
      if (webpUrl.length <= MAX_DATA_URL_LENGTH) {
        return webpUrl;
      }
      const jpegUrl = encodeCanvas(canvas, 'image/jpeg', quality);
      if (jpegUrl.length <= MAX_DATA_URL_LENGTH) {
        return jpegUrl;
      }
    }
  }

  throw new Error('Image is still too large after compression. Try a smaller photo.');
}
