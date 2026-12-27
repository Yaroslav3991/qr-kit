// URLSearchParams escapes Base64 padding and some symbols. A longer prefix can
// actually produce a shorter URL. Test in descending order for every supported QR.
export function fitPrefix(text, budget, encode, fits) {
  const points = [];
  for (const point of text) {
    if (points.length >= budget) break;
    points.push(point);
  }
  // Keep non-QR callers with very large budgets from doing quadratic work.
  if (budget > 1024) {
    let lo = 1,
      hi = points.length,
      best = '';
    while (lo <= hi) {
      const mid = Math.floor((lo + hi) / 2);
      const candidate = encode(points.slice(0, mid).join(''));
      if (fits(candidate)) {
        best = candidate;
        lo = mid + 1;
      } else hi = mid - 1;
    }
    return best;
  }
  while (points.length) {
    const candidate = encode(points.join(''));
    if (fits(candidate)) return candidate;
    points.pop();
  }
  return '';
}
