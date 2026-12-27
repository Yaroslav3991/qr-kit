export function moduleRadius(ms) {
  return Math.min(ms / 2, Math.max(1, Math.round(ms * 0.35)));
}
