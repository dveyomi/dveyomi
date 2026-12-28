/**
 * A zip holding one file, stored (not compressed): the "Download my data" file is pocket-data.zip (I3d)
 * with the JSON inside. Stored keeps it to a few lines with no library; any unzip reads it.
 */

const TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(bytes: Uint8Array): number {
  let c = 0xffffffff;
  for (const b of bytes) c = TABLE[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

/** MS-DOS time and date, as zip headers keep them. */
function dos(at: Date): { time: number; date: number } {
  return {
    time: (at.getUTCHours() << 11) | (at.getUTCMinutes() << 5) | Math.floor(at.getUTCSeconds() / 2),
    date: ((at.getUTCFullYear() - 1980) << 9) | ((at.getUTCMonth() + 1) << 5) | at.getUTCDate(),
  };
}

export function zipOne(name: string, text: string, at: Date = new Date()): Uint8Array<ArrayBuffer> {
  const enc = new TextEncoder();
  const file = enc.encode(text);
  const path = enc.encode(name);
  const crc = crc32(file);
  const { time, date } = dos(at);
  const local = new DataView(new ArrayBuffer(30));
  const central = new DataView(new ArrayBuffer(46));
  const end = new DataView(new ArrayBuffer(22));
  // Local file header. Flag bit 11: the name is UTF-8.
  local.setUint32(0, 0x04034b50, true);
  local.setUint16(4, 20, true);
  local.setUint16(6, 0x0800, true);
  local.setUint16(10, time, true);
  local.setUint16(12, date, true);
  local.setUint32(14, crc, true);
  local.setUint32(18, file.length, true);
  local.setUint32(22, file.length, true);
  local.setUint16(26, path.length, true);
  // Central directory entry.
  central.setUint32(0, 0x02014b50, true);
  central.setUint16(4, 20, true);
  central.setUint16(6, 20, true);
  central.setUint16(8, 0x0800, true);
  central.setUint16(12, time, true);
  central.setUint16(14, date, true);
  central.setUint32(16, crc, true);
  central.setUint32(20, file.length, true);
  central.setUint32(24, file.length, true);
  central.setUint16(28, path.length, true);
  const centralAt = 30 + path.length + file.length;
  // End of central directory.
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, 1, true);
  end.setUint16(10, 1, true);
  end.setUint32(12, 46 + path.length, true);
  end.setUint32(16, centralAt, true);
  const out = new Uint8Array(centralAt + 46 + path.length + 22);
  out.set(new Uint8Array(local.buffer), 0);
  out.set(path, 30);
  out.set(file, 30 + path.length);
  out.set(new Uint8Array(central.buffer), centralAt);
  out.set(path, centralAt + 46);
  out.set(new Uint8Array(end.buffer), centralAt + 46 + path.length);
  return out;
}
