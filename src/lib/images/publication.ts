export const staticPhotoPattern =
  /^\/images\/projects\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})-([a-f0-9]{64})\.webp$/;
export function staticPhotoPath(id: string, sha256: string) {
  return `/images/projects/${id}-${sha256}.webp`;
}
