// ---------- GF(256) and Reed-Solomon ----------

const GF = (() => {
  const exp = new Uint8Array(512);
  const log = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    exp[i] = x;
    log[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) exp[i] = exp[i - 255];
  return {
    exp,
    log,
    mul: (a, b) => (a && b ? exp[log[a] + log[b]] : 0),
  };
})();

// Block sizes repeat within a single symbol and across symbols of the same version.
const generators = new Map();
function rsGeneratorPoly(deg) {
  if (generators.has(deg)) return generators.get(deg);
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) {
      next[j] ^= GF.mul(poly[j], 1);
      next[j + 1] ^= GF.mul(poly[j], GF.exp[i]);
    }
    poly = next;
  }
  generators.set(deg, poly);
  return poly;
}

export function rsCompute(data, ecCount) {
  const gen = rsGeneratorPoly(ecCount);
  const res = new Array(ecCount).fill(0);
  for (const d of data) {
    const f = d ^ res[0];
    for (let i = 0; i < ecCount - 1; i++) res[i] = res[i + 1];
    res[ecCount - 1] = 0;
    for (let j = 0; j < ecCount; j++) {
      res[j] ^= GF.mul(gen[j + 1], f);
    }
  }
  return res;
}
