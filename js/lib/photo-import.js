const exportsName = /^exports$/i;
const acceptedExtension = /\.(jpe?g|png|webp)$/i;
const tags = [
  "Make", "Model", "LensModel", "FocalLength", "FNumber", "ExposureTime",
  "ISO", "ISOSpeed", "DateTimeOriginal", "Orientation", "ExifImageWidth", "ExifImageHeight",
  "ImageWidth", "ImageHeight"
];
export const photoNameOrder = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });

export function isPhotoName(name) {
  return !/^[.~]/.test(name) && acceptedExtension.test(name);
}

export async function readPhotoDirectory(handle) {
  const isExports = exportsName.test(handle.name);
  let directory = handle;
  if (!isExports) {
    directory = undefined;
    for await (const entry of handle.values()) {
      if (entry.kind === "directory" && exportsName.test(entry.name)) {
        directory = entry;
        if (entry.name === "Exports") break;
      }
    }
    directory ??= handle;
  }

  const entries = [];
  for await (const entry of directory.values()) {
    if (entry.kind === "file" && isPhotoName(entry.name)) entries.push(entry);
  }
  return { entries, folderName: isExports ? "" : handle.name };
}

export function readFolderSelection(files) {
  const folderName = files[0]?.webkitRelativePath.split("/")[0] || "";
  if (!folderName) return { entries: files, folderName: "" };
  const isExports = exportsName.test(folderName);
  const paths = files.map((file) => ({ file, parts: file.webkitRelativePath.split("/") }));
  const subdirectories = paths.filter(({ parts }) => parts.length > 2).map(({ parts }) => parts[1]);
  const subdirectory = subdirectories.includes("Exports") ? "Exports" : subdirectories.find((name) => exportsName.test(name));

  const entries = paths
    .filter(({ parts }) => isExports || !subdirectory ? parts.length === 2 : parts.length === 3 && parts[1] === subdirectory)
    .map(({ file }) => file).filter((file) => isPhotoName(file.name));
  return { entries, folderName: isExports ? "" : folderName };
}

export function folderAlbumFields(name) {
  const match = /^(\d{4})(\d{2})(\d{2})_(.+)$/u.exec(name);
  if (!match) return { title: name };
  const [, year, month, day, theme] = match;
  const title = theme.trim();
  if (!title) return {};
  const date = [year, month, day].join("-");
  const parsed = new Date(date + "T00:00:00Z");
  return {
    title,
    creation_date: Number(year) > 0 && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
      ? date : ""
  };
}

export async function photoHash(file) {
  const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

// WebP stores its EXIF payload as a TIFF block inside a RIFF chunk.
async function webpExifSource(file) {
  const header = await file.slice(0, 12).arrayBuffer();
  if (header.byteLength !== 12) return null;
  const view = new DataView(header);
  if (view.getUint32(0) !== 0x52494646 || view.getUint32(8) !== 0x57454250) return null;
  const end = Math.min(file.size, 8 + view.getUint32(4, true));
  for (let offset = 12; offset + 8 <= end;) {
    const chunk = new DataView(await file.slice(offset, offset + 8).arrayBuffer());
    const size = chunk.getUint32(4, true);
    const dataOffset = offset + 8;
    if (dataOffset + size > end) break;
    if (chunk.getUint32(0) === 0x45584946) {
      const prefix = new Uint8Array(await file.slice(dataOffset, dataOffset + Math.min(6, size)).arrayBuffer());
      const skip = String.fromCharCode(...prefix) === "Exif\0\0" ? 6 : 0;
      return file.slice(dataOffset + skip, dataOffset + size);
    }
    offset = dataOffset + size + (size % 2);
  }
  return null;
}

export async function loadExifParser() {
  const { parse } = await import("../vendor/exifr-7.1.3.js");
  return async (file) => {
    const source = /\.webp$/i.test(file.name) ? await webpExifSource(file) : file;
    if (!source) return {};
    return await parse(source, {
      pick: tags, gps: false, makerNote: false, userComment: false, interop: false,
      xmp: false, icc: false, iptc: false, jfif: false, translateValues: false
    }) || {};
  };
}

export async function photoThumbnail(file) {
  const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  const canvas = document.createElement("canvas");
  try {
    const { width, height } = bitmap;
    const scale = Math.min(1, 420 / Math.max(width, height));
    canvas.width = Math.max(1, Math.round(width * scale));
    canvas.height = Math.max(1, Math.round(height * scale));
    canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/webp", 0.86));
    if (!blob) throw new Error("无法生成预览");
    return { blob, width, height };
  } finally {
    bitmap.close();
    canvas.width = canvas.height = 1;
  }
}

function textTag(value) {
  return typeof value === "string" ? value.trim() : "";
}

function cameraName(metadata) {
  const make = textTag(metadata.Make).replace(/\s+(corporation|corp\.?|inc\.?|ltd\.?)$/i, "");
  const model = textTag(metadata.Model);
  if (!make || model.toLowerCase().startsWith(make.toLowerCase())) return model || make;
  return [make, model].filter(Boolean).join(" ");
}

function textSummary(values) {
  const distinct = new Map();
  for (const value of values.filter(Boolean)) {
    if (!distinct.has(value.toLowerCase())) distinct.set(value.toLowerCase(), value);
  }
  return [...distinct.values()].join(" / ");
}

const decimal = (value) => String(Number(value.toPrecision(8)));

function exposure(value) {
  if (value < 1) {
    const reciprocal = 1 / value;
    const denominator = Math.round(reciprocal);
    if (Math.abs(denominator - reciprocal) < 0.00001) return "1/" + denominator;
  }
  return decimal(value);
}

function range(values, format = decimal, suffix = "", longestFirst = false) {
  const numbers = values.flat().filter((value) => Number.isFinite(value) && value > 0);
  if (!numbers.length) return "";
  const min = Math.min(...numbers);
  const max = Math.max(...numbers);
  if (min === max) return format(min) + suffix;
  return [longestFirst ? format(max) : format(min), longestFirst ? format(min) : format(max)].join("–") + suffix;
}

export function summarizePhotoMetadata(photos) {
  const metadata = photos.map((photo) => photo.metadata);
  const aperture = range(metadata.map((item) => item.FNumber));
  return {
    camera_model: textSummary(metadata.map(cameraName)),
    lens: textSummary(metadata.map((item) => textTag(item.LensModel))),
    focal_length: range(metadata.map((item) => item.FocalLength), decimal, " mm"),
    aperture: aperture ? "f/" + aperture : "",
    shutter: range(metadata.map((item) => item.ExposureTime), exposure, " s", true),
    iso: range(metadata.map((item) => item.ISO ?? item.ISOSpeed))
  };
}

function takenTime(photo) {
  const original = photo.metadata.DateTimeOriginal;
  const time = original instanceof Date ? original.getTime() : NaN;
  return Number.isFinite(time) ? time : null;
}

// Use the workstation's local calendar date, not the UTC upload date.
export function artworkTitle(file) {
  const date = new Date(file.lastModified);
  if (!Number.isFinite(date.getTime())) return file.name.replace(/\.[^.]+$/, "");
  return [date.getFullYear() % 100, date.getMonth() + 1, date.getDate()]
    .map(value => String(value).padStart(2, "0")).join("");
}

export function sortPhotos(photos, order) {
  if (order === "manual") return photos.slice();
  return [...photos].sort((left, right) => {
    const nameOrder = () => photoNameOrder.compare(left.file.name, right.file.name) || left.index - right.index;
    if (order === "name") return nameOrder();
    const a = takenTime(left);
    const b = takenTime(right);
    if (a == null || b == null) return a == null && b == null ? left.index - right.index : a == null ? 1 : -1;
    return (order === "date-desc" ? b - a : a - b) || nameOrder();
  });
}
