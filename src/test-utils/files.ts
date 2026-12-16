export function imageFile(name = "photo.png", type = "image/png", bytes = 2048): File {
  return new File([new Uint8Array(bytes)], name, { type });
}
