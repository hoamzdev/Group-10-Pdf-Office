

const NAME_DELIMITER = new Set([
  0x00, 0x09, 0x0a, 0x0c, 0x0d, 0x20, 0x28, 0x29, 0x3c, 0x3e, 0x5b, 0x5d, 0x7b,
  0x7d, 0x2f, 0x25,
]);

function containsPdfName(bytes: Uint8Array, name: string): boolean {
  const first = name.charCodeAt(0);
  let from = 0;
  while (from <= bytes.length - name.length) {
    const idx = bytes.indexOf(first, from);
    if (idx === -1 || idx > bytes.length - name.length) return false;
    let match = true;
    for (let j = 1; j < name.length; j++) {
      if (bytes[idx + j] !== name.charCodeAt(j)) {
        match = false;
        break;
      }
    }
    const after = idx + name.length;
    if (match && (after === bytes.length || NAME_DELIMITER.has(bytes[after]))) {
      return true;
    }
    from = idx + 1;
  }
  return false;
}

const acroFormResults = new WeakMap<
  ArrayBuffer,
  { offset: number; length: number; result: boolean }
>();

export function hasAcroForm(bytes: Uint8Array): boolean {
  const key = bytes.buffer as ArrayBuffer;
  const cached = acroFormResults.get(key);
  if (
    cached &&
    cached.offset === bytes.byteOffset &&
    cached.length === bytes.byteLength
  ) {
    return cached.result;
  }
  const result = containsPdfName(bytes, "/AcroForm");
  acroFormResults.set(key, {
    offset: bytes.byteOffset,
    length: bytes.byteLength,
    result,
  });
  return result;
}
