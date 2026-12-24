export const imageSettings = Object.freeze({
  display: { edge: 3000, quality: 0.92 },
  thumb: { edge: 480, quality: 0.82 },
  maxBytes: 10 * 1024 * 1024
});

function encode(canvas, type, quality) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) reject(new Error("图像编码失败"));
      else resolve(blob);
    }, type, quality);
  });
}

async function resize(bitmap, settings, type, preserveAlpha) {
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, settings.edge / Math.max(bitmap.width, bitmap.height));
  canvas.width = Math.round(bitmap.width * scale) || 1;
  canvas.height = Math.round(bitmap.height * scale) || 1;
  try {
    const context = canvas.getContext("2d");
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    let blob = await encode(canvas, type, settings.quality);
    if (type === "image/webp" && blob.type !== type) {
      if (preserveAlpha && settings === imageSettings.thumb) {
        context.globalCompositeOperation = "destination-over";
        context.fillStyle = "#fff";
        context.fillRect(0, 0, canvas.width, canvas.height);
      }
      const fallback = preserveAlpha && settings === imageSettings.display ? "image/png" : "image/jpeg";
      blob = await encode(canvas, fallback, settings.quality);
    }
    if (blob.size > imageSettings.maxBytes && type === "image/jpeg") {
      blob = await encode(canvas, type, 0.88);
    }
    if (!blob.size || blob.size > imageSettings.maxBytes) throw new Error("编码结果为空或超过 10 MB");
    return blob;
  } finally {
    canvas.width = canvas.height = 1;
  }
}

// The importer has already read EXIF. Only newly rendered pixels reach Storage.
export async function prepareImages(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const alpha = /\.(png|webp)$/i.test(file.name);
    const display = await resize(bitmap, imageSettings.display, alpha ? "image/webp" : "image/jpeg", alpha);
    const thumb = await resize(bitmap, imageSettings.thumb, "image/webp", alpha);
    return { display, thumb };
  } finally {
    bitmap.close();
  }
}

export async function makeThumbnail(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  try {
    const blob = await resize(bitmap, imageSettings.thumb, "image/webp", true);
    return new File([blob], blob.type === "image/webp" ? "thumb.webp" : "thumb.jpg", {type: blob.type});
  } finally {
    bitmap.close();
  }
}
