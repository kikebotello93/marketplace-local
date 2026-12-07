const imageTypes = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
} as const;

export const catalogImageAccept = ".jpg,.jpeg,.png,.webp";

export function catalogImageFormat(file: File) {
  const extensionStart = file.name.lastIndexOf(".");
  const extension = file.name.slice(extensionStart + 1).toLowerCase() as keyof typeof imageTypes;
  const contentType = imageTypes[extension];
  if (extensionStart < 0 || !Object.hasOwn(imageTypes, extension) || (file.type && file.type !== contentType)) {
    throw new Error("Selecciona una imagen JPG, PNG o WebP.");
  }
  return { extensionStart, extension, contentType };
}
