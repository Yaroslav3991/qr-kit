function applyMask(M, size, maskId, funcMask) {
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      if (!funcMask[i] && maskFn(maskId, x, y)) {
        M[i] ^= 1;
      }
    }
  }
}

function maskFn(id, x, y) {
  switch (id) {
    case 0:
      return (x + y) % 2 === 0;
    case 1:
      return y % 2 === 0;
    case 2:
      return x % 3 === 0;
    case 3:
      return (x + y) % 3 === 0;
    case 4:
      return (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0;
    case 5:
      return ((x * y) % 2) + ((x * y) % 3) === 0;
    case 6:
      return (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
    case 7:
      return (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
    default:
      return false;
  }
}

function penaltyScore(M, size) {
  let score = 0;
  const lp = (arr) => {
    let s = 0,
      run = arr[0],
      len = 1;
    for (let i = 1; i < arr.length; i++) {
      if (arr[i] === run) len++;
      else {
        if (len >= 5) s += 3 + (len - 5);
        run = arr[i];
        len = 1;
      }
    }
    if (len >= 5) s += 3 + (len - 5);
    return s;
  };
  const row = new Uint8Array(size);
  const col = new Uint8Array(size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) row[x] = M[y * size + x];
    score += lp(row);
  }
  for (let x = 0; x < size; x++) {
    for (let y = 0; y < size; y++) col[y] = M[y * size + x];
    score += lp(col);
  }
  for (let y = 0; y < size - 1; y++) {
    for (let x = 0; x < size - 1; x++) {
      const c =
        M[y * size + x] + M[y * size + x + 1] + M[(y + 1) * size + x] + M[(y + 1) * size + x + 1];
      if (c === 0 || c === 4) score += 3;
    }
  }
  // Count both orientations, including overlapping occurrences.
  for (let y = 0; y < size; y++) {
    let rowBits = 0,
      colBits = 0;
    for (let x = 0; x < size; x++) {
      rowBits = ((rowBits << 1) | M[y * size + x]) & 0x7ff;
      colBits = ((colBits << 1) | M[x * size + y]) & 0x7ff;
      if (x < 10) continue;
      if (rowBits === 0x5d0 || rowBits === 0x05d) score += 40;
      if (colBits === 0x5d0 || colBits === 0x05d) score += 40;
    }
  }
  let black = 0;
  for (let i = 0; i < M.length; i++) if (M[i]) black++;
  const pct = (black * 100) / M.length;
  score += Math.floor(Math.abs(pct - 50) / 5) * 10;
  return score;
}

function eccLevelBits(l) {
  return l === 'L' ? 1 : l === 'M' ? 0 : l === 'Q' ? 3 : 2;
}

function formatBCH(d) {
  let v = d << 10;
  const gp = 0x537;
  for (let i = 14; i >= 10; i--) if ((v >> i) & 1) v ^= gp << (i - 10);
  return v & 0x3ff;
}

function writeFormatInfo(M, size, ecc2, maskId) {
  const data = (ecc2 << 3) | (maskId & 7);
  const bch = formatBCH(data);
  const val = ((data << 10) | bch) ^ 0x5412;

  const setBit = (x, y, bit) => {
    M[y * size + x] = bit ? 1 : 0;
  };

  for (let i = 0; i < 6; i++) {
    setBit(8, i, (val >> i) & 1);
    setBit(i, 8, (val >> i) & 1);
  }
  setBit(8, 7, (val >> 6) & 1);
  setBit(8, 8, (val >> 7) & 1);
  setBit(7, 8, (val >> 8) & 1);
  for (let i = 9; i < 15; i++) {
    setBit(14 - i, 8, (val >> i) & 1);
  }
  for (let i = 0; i < 8; i++) {
    setBit(size - 1 - i, 8, (val >> i) & 1);
  }
  for (let i = 8; i < 15; i++) {
    setBit(8, size - 15 + i, (val >> i) & 1);
  }
}

function versionBCH(ver) {
  let v = (ver & 0x3f) << 12;
  const gp = 0x1f25;
  for (let i = 17; i >= 12; i--) if ((v >> i) & 1) v ^= gp << (i - 12);
  return v & 0xfff;
}

function writeVersionInfo(M, size, version) {
  if (version < 7) return;
  const bits = ((version & 0x3f) << 12) | versionBCH(version & 0x3f);
  for (let y = 0; y < 3; y++) {
    for (let x = 0; x < 6; x++) {
      const idx = y + 3 * x;
      M[(size - 11 + y) * size + x] = (bits >> idx) & 1;
    }
  }
  for (let y = 0; y < 6; y++) {
    for (let x = 0; x < 3; x++) {
      const idx = y * 3 + x;
      M[y * size + (size - 11 + x)] = (bits >> idx) & 1;
    }
  }
}

export function maskMatrix(modules, size, functionMask, version, eccLevel) {
  writeVersionInfo(modules, size, version);
  let bestScore = Infinity,
    best;
  for (let mask = 0; mask < 8; mask++) {
    const candidate = modules.slice();
    applyMask(candidate, size, mask, functionMask);
    writeFormatInfo(candidate, size, eccLevelBits(eccLevel), mask);
    const score = penaltyScore(candidate, size);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}
