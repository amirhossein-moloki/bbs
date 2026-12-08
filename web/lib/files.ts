export const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp";
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

const ALLOWED_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function imageFileError(file: File): string | null {
  if (!ALLOWED_TYPES.has(file.type)) {
    return "فقط تصویر JPEG، PNG یا WebP مجاز است.";
  }
  if (file.size > MAX_IMAGE_BYTES) {
    return "حجم تصویر باید کمتر از ۵ مگابایت باشد.";
  }
  return null;
}

export function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error("read_failed"));
    reader.readAsDataURL(file);
  });
}
