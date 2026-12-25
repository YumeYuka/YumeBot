export function base64ToBytes(base64Value: string) {
  const binaryValue = window.atob(base64Value.replace(/\s+/g, ""));
  const bytes = new Uint8Array(binaryValue.length);

  for (let byteIndex = 0; byteIndex < binaryValue.length; byteIndex += 1) {
    bytes[byteIndex] = binaryValue.charCodeAt(byteIndex);
  }

  return bytes;
}

export function bytesToBase64(bytes: Uint8Array) {
  let binaryValue = "";

  for (const byte of bytes) {
    binaryValue += String.fromCharCode(byte);
  }

  return window.btoa(binaryValue);
}

export function bytesToBase64Url(bytes: Uint8Array) {
  return bytesToBase64(bytes).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

export function bytesToArrayBuffer(bytes: Uint8Array) {
  return new Uint8Array(bytes).buffer as ArrayBuffer;
}

export function concatenateBytes(...byteArrays: Uint8Array[]) {
  const totalLength = byteArrays.reduce((length, bytes) => length + bytes.length, 0);
  const mergedBytes = new Uint8Array(totalLength);
  let offset = 0;

  for (const bytes of byteArrays) {
    mergedBytes.set(bytes, offset);
    offset += bytes.length;
  }

  return mergedBytes;
}

export function decodeUtf8(bytes: Uint8Array) {
  return new TextDecoder().decode(bytes);
}
