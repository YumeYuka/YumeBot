import { verifyAsync as verifyEd25519Signature } from "@noble/ed25519";
import type { PublicKeyRecord } from "../types";
import {
  base64ToBytes,
  bytesToArrayBuffer,
  bytesToBase64Url,
  concatenateBytes,
  decodeUtf8,
} from "../utils/binary";

export const SSH_ED25519_KEY_TYPE = "ssh-ed25519";
export const SSH_RSA_KEY_TYPE = "ssh-rsa";
export const SSH_SK_ED25519_KEY_TYPE = "sk-ssh-ed25519@openssh.com";
export const SSH_SK_ECDSA_KEY_TYPE = "sk-ecdsa-sha2-nistp256@openssh.com";
export const SSH_SIGNATURE_BEGIN = "-----BEGIN SSH SIGNATURE-----";

const SSH_SIGNATURE_MAGIC = "SSHSIG";
const SSH_SIGNATURE_END = "-----END SSH SIGNATURE-----";
const textEncoder = new TextEncoder();
const SSH_ECDSA_KEY_PARAMS = {
  "ecdsa-sha2-nistp256": {
    coordinateLength: 32,
    hash: "SHA-256",
    sshCurveName: "nistp256",
    webCryptoCurveName: "P-256",
  },
  "ecdsa-sha2-nistp384": {
    coordinateLength: 48,
    hash: "SHA-384",
    sshCurveName: "nistp384",
    webCryptoCurveName: "P-384",
  },
  "ecdsa-sha2-nistp521": {
    coordinateLength: 66,
    hash: "SHA-512",
    sshCurveName: "nistp521",
    webCryptoCurveName: "P-521",
  },
} as const;

type SshEcdsaKeyType = keyof typeof SSH_ECDSA_KEY_PARAMS;

type ParsedSshRsaPublicKey = {
  exponent: Uint8Array;
  modulus: Uint8Array;
};

type ParsedSshPublicKey =
  | {
      type: typeof SSH_ED25519_KEY_TYPE;
      key: Uint8Array;
    }
  | {
      type: typeof SSH_RSA_KEY_TYPE;
      exponent: Uint8Array;
      modulus: Uint8Array;
    }
  | {
      type: SshEcdsaKeyType;
      key: Uint8Array;
    }
  | {
      type: typeof SSH_SK_ED25519_KEY_TYPE;
      application: string;
      key: Uint8Array;
    }
  | {
      type: typeof SSH_SK_ECDSA_KEY_TYPE;
      application: string;
      key: Uint8Array;
    };

export type ParsedSshSignature = {
  hashAlgorithm: string;
  namespace: string;
  signature: Uint8Array;
  signatureType: string;
};

export function isVerifiableSshKeyType(keyType: string) {
  return (
    keyType === SSH_ED25519_KEY_TYPE ||
    keyType === SSH_RSA_KEY_TYPE ||
    keyType === SSH_SK_ED25519_KEY_TYPE ||
    keyType === SSH_SK_ECDSA_KEY_TYPE ||
    isSshEcdsaKeyType(keyType)
  );
}

export function isSupportedRsaSignatureType(signatureType: string) {
  return signatureType === "rsa-sha2-256" || signatureType === "rsa-sha2-512";
}

function isSshEcdsaKeyType(keyType: string): keyType is SshEcdsaKeyType {
  return Object.hasOwn(SSH_ECDSA_KEY_PARAMS, keyType);
}

function readSshString(bytes: Uint8Array, cursor: { offset: number }) {
  const lengthView = new DataView(bytes.buffer, bytes.byteOffset + cursor.offset, 4);
  const valueLength = lengthView.getUint32(0);
  cursor.offset += 4;

  const value = bytes.slice(cursor.offset, cursor.offset + valueLength);
  cursor.offset += valueLength;

  return value;
}

function writeSshString(bytes: Uint8Array) {
  const lengthBytes = new Uint8Array(4);
  new DataView(lengthBytes.buffer).setUint32(0, bytes.length);

  return concatenateBytes(lengthBytes, bytes);
}

function trimPositiveIntegerBytes(bytes: Uint8Array) {
  let trimIndex = 0;

  while (trimIndex < bytes.length - 1 && bytes[trimIndex] === 0) {
    trimIndex += 1;
  }

  return bytes.slice(trimIndex);
}

function parseSshRsaPublicKey(publicKey: string): ParsedSshRsaPublicKey {
  const [keyType, keyBody] = publicKey.trim().split(/\s+/);

  if (keyType !== SSH_RSA_KEY_TYPE || !keyBody) {
    throw new Error("当前仅支持 ssh-rsa 公钥校验");
  }

  const keyBytes = base64ToBytes(keyBody);
  const cursor = { offset: 0 };
  const embeddedType = decodeUtf8(readSshString(keyBytes, cursor));

  if (embeddedType !== SSH_RSA_KEY_TYPE) {
    throw new Error("GitHub 公钥内容不是 ssh-rsa");
  }

  return {
    exponent: trimPositiveIntegerBytes(readSshString(keyBytes, cursor)),
    modulus: trimPositiveIntegerBytes(readSshString(keyBytes, cursor)),
  };
}

function parseSshPublicKey(publicKey: string): ParsedSshPublicKey {
  const [keyType, keyBody] = publicKey.trim().split(/\s+/);

  if (!keyBody) {
    throw new Error("GitHub 公钥格式不正确");
  }

  if (keyType === SSH_RSA_KEY_TYPE) {
    return {
      type: SSH_RSA_KEY_TYPE,
      ...parseSshRsaPublicKey(publicKey),
    };
  }

  const keyBytes = base64ToBytes(keyBody);
  const cursor = { offset: 0 };
  const embeddedType = decodeUtf8(readSshString(keyBytes, cursor));

  if (isSshEcdsaKeyType(keyType)) {
    const ecdsaParams = SSH_ECDSA_KEY_PARAMS[keyType];
    const curveName = decodeUtf8(readSshString(keyBytes, cursor));

    if (embeddedType !== keyType || curveName !== ecdsaParams.sshCurveName) {
      throw new Error("GitHub 公钥内容不是有效的 ECDSA 公钥");
    }

    return {
      type: keyType,
      key: readSshString(keyBytes, cursor),
    };
  }

  if (keyType === SSH_SK_ED25519_KEY_TYPE) {
    if (embeddedType !== SSH_SK_ED25519_KEY_TYPE) {
      throw new Error("GitHub 公钥内容不是 sk-ssh-ed25519");
    }

    return {
      type: SSH_SK_ED25519_KEY_TYPE,
      key: readSshString(keyBytes, cursor),
      application: decodeUtf8(readSshString(keyBytes, cursor)),
    };
  }

  if (keyType === SSH_SK_ECDSA_KEY_TYPE) {
    const curveName = decodeUtf8(readSshString(keyBytes, cursor));

    if (embeddedType !== SSH_SK_ECDSA_KEY_TYPE || curveName !== "nistp256") {
      throw new Error("GitHub 公钥内容不是 sk-ecdsa-sha2-nistp256");
    }

    return {
      type: SSH_SK_ECDSA_KEY_TYPE,
      key: readSshString(keyBytes, cursor),
      application: decodeUtf8(readSshString(keyBytes, cursor)),
    };
  }

  if (keyType !== SSH_ED25519_KEY_TYPE) {
    throw new Error("当前仅支持 GitHub 可用的 Ed25519、RSA、ECDSA 和安全密钥校验");
  }

  if (embeddedType !== SSH_ED25519_KEY_TYPE) {
    throw new Error("GitHub 公钥内容不是 ssh-ed25519");
  }

  return {
    type: SSH_ED25519_KEY_TYPE,
    key: readSshString(keyBytes, cursor),
  };
}

async function importSshRsaPublicKey(
  parsedKey: Extract<ParsedSshPublicKey, { type: typeof SSH_RSA_KEY_TYPE }>,
  hash: "SHA-256" | "SHA-512",
) {
  const algorithm = hash === "SHA-512" ? "RS512" : "RS256";

  return window.crypto.subtle.importKey(
    "jwk",
    {
      kty: "RSA",
      e: bytesToBase64Url(parsedKey.exponent),
      n: bytesToBase64Url(parsedKey.modulus),
      alg: algorithm,
      ext: true,
    },
    { name: "RSASSA-PKCS1-v1_5", hash },
    false,
    ["verify"],
  );
}

async function verifyEd25519WithWebCrypto(
  publicKey: Uint8Array,
  signature: Uint8Array,
  signedPayload: Uint8Array,
) {
  const cryptoKey = await window.crypto.subtle.importKey(
    "raw",
    bytesToArrayBuffer(publicKey),
    "Ed25519",
    false,
    ["verify"],
  );

  return window.crypto.subtle.verify(
    "Ed25519",
    cryptoKey,
    bytesToArrayBuffer(signature),
    bytesToArrayBuffer(signedPayload),
  );
}

async function verifyEd25519(
  publicKey: Uint8Array,
  signature: Uint8Array,
  signedPayload: Uint8Array,
) {
  const webCryptoResult = await runCatching(() =>
    verifyEd25519WithWebCrypto(publicKey, signature, signedPayload),
  );

  if (webCryptoResult !== undefined) {
    return webCryptoResult;
  }

  return verifyEd25519Signature(signature, signedPayload, publicKey, {
    zip215: false,
  });
}

async function runCatching<T>(callback: () => Promise<T>) {
  try {
    return await callback();
  } catch {
    return undefined;
  }
}

function leftPadBytes(bytes: Uint8Array, targetLength: number) {
  const normalizedBytes = trimPositiveIntegerBytes(bytes);

  if (normalizedBytes.length > targetLength) {
    throw new Error("ECDSA 签名长度不正确");
  }

  const paddedBytes = new Uint8Array(targetLength);
  paddedBytes.set(normalizedBytes, targetLength - normalizedBytes.length);

  return paddedBytes;
}

function formatSshEcdsaSignature(signature: Uint8Array, coordinateLength: number) {
  const cursor = { offset: 0 };
  const r = readSshString(signature, cursor);
  const s = readSshString(signature, cursor);

  return concatenateBytes(leftPadBytes(r, coordinateLength), leftPadBytes(s, coordinateLength));
}

async function digestSha256(bytes: Uint8Array) {
  return new Uint8Array(await window.crypto.subtle.digest("SHA-256", bytesToArrayBuffer(bytes)));
}

function readSecurityKeySignature(signature: Uint8Array) {
  const cursor = { offset: 0 };
  const signatureType = decodeUtf8(readSshString(signature, cursor));
  const signatureBlob = readSshString(signature, cursor);
  const signatureFlags = signature[cursor.offset];
  cursor.offset += 1;

  const counterView = new DataView(signature.buffer, signature.byteOffset + cursor.offset, 4);
  const signatureCounter = counterView.getUint32(0);

  return {
    signatureBlob,
    signatureCounter,
    signatureFlags,
    signatureType,
  };
}

async function createSecurityKeySignedPayload(application: string, signedPayload: Uint8Array) {
  const appHash = await digestSha256(textEncoder.encode(application));
  const messageHash = await digestSha256(signedPayload);
  const flags = new Uint8Array(1);
  const counter = new Uint8Array(4);

  return {
    createPayload(signatureFlags: number, signatureCounter: number) {
      flags[0] = signatureFlags;
      new DataView(counter.buffer).setUint32(0, signatureCounter);

      return concatenateBytes(appHash, flags, counter, messageHash);
    },
  };
}

function extractSshSignatureBody(signatureText: string) {
  const trimmedSignature = signatureText.trim();

  if (!trimmedSignature.includes(SSH_SIGNATURE_BEGIN)) {
    return undefined;
  }

  return trimmedSignature
    .replace(SSH_SIGNATURE_BEGIN, "")
    .replace(SSH_SIGNATURE_END, "")
    .replace(/\s+/g, "");
}

export function parseSshSignature(signatureText: string): ParsedSshSignature {
  const armoredBody = extractSshSignatureBody(signatureText);

  if (!armoredBody) {
    throw new Error("请粘贴 SSH SIGNATURE 签名块");
  }

  const signatureBytes = base64ToBytes(armoredBody);
  const cursor = { offset: SSH_SIGNATURE_MAGIC.length };
  const magic = decodeUtf8(signatureBytes.slice(0, SSH_SIGNATURE_MAGIC.length));

  if (magic !== SSH_SIGNATURE_MAGIC) {
    throw new Error("SSH 签名格式不正确");
  }

  cursor.offset += 4;
  readSshString(signatureBytes, cursor);

  const namespace = decodeUtf8(readSshString(signatureBytes, cursor));
  readSshString(signatureBytes, cursor);

  const hashAlgorithm = decodeUtf8(readSshString(signatureBytes, cursor));
  const signatureBlob = readSshString(signatureBytes, cursor);
  const signatureCursor = { offset: 0 };
  const signatureType = decodeUtf8(readSshString(signatureBlob, signatureCursor));
  const signature = readSshString(signatureBlob, signatureCursor);

  return {
    hashAlgorithm,
    namespace,
    signature,
    signatureType,
  };
}

async function createSshSignedPayload(parsedSignature: ParsedSshSignature, message: string) {
  if (parsedSignature.hashAlgorithm !== "sha512" && parsedSignature.hashAlgorithm !== "sha256") {
    throw new Error("SSH 签名 hash 算法不支持");
  }

  const hashName = parsedSignature.hashAlgorithm === "sha512" ? "SHA-512" : "SHA-256";
  const messageHash = new Uint8Array(
    await window.crypto.subtle.digest(hashName, textEncoder.encode(message)),
  );

  return concatenateBytes(
    textEncoder.encode(SSH_SIGNATURE_MAGIC),
    writeSshString(textEncoder.encode(parsedSignature.namespace)),
    writeSshString(new Uint8Array()),
    writeSshString(textEncoder.encode(parsedSignature.hashAlgorithm)),
    writeSshString(messageHash),
  );
}

export async function verifySshSignature(
  publicKey: PublicKeyRecord,
  parsedSignature: ParsedSshSignature,
  message: string,
) {
  const parsedPublicKey = parseSshPublicKey(publicKey.key);
  const signedPayload = await createSshSignedPayload(parsedSignature, message);

  if (
    parsedPublicKey.type === SSH_ED25519_KEY_TYPE &&
    parsedSignature.signatureType === SSH_ED25519_KEY_TYPE
  ) {
    return verifyEd25519(parsedPublicKey.key, parsedSignature.signature, signedPayload);
  }

  if (parsedPublicKey.type === SSH_RSA_KEY_TYPE) {
    if (!isSupportedRsaSignatureType(parsedSignature.signatureType)) {
      return false;
    }

    const hash = parsedSignature.signatureType === "rsa-sha2-512" ? "SHA-512" : "SHA-256";
    const cryptoKey = await importSshRsaPublicKey(parsedPublicKey, hash);

    return window.crypto.subtle.verify(
      { name: "RSASSA-PKCS1-v1_5" },
      cryptoKey,
      bytesToArrayBuffer(parsedSignature.signature),
      bytesToArrayBuffer(signedPayload),
    );
  }

  if (isSshEcdsaKeyType(parsedPublicKey.type)) {
    if (parsedSignature.signatureType !== parsedPublicKey.type) {
      return false;
    }

    const ecdsaParams = SSH_ECDSA_KEY_PARAMS[parsedPublicKey.type];
    const cryptoKey = await window.crypto.subtle.importKey(
      "raw",
      bytesToArrayBuffer(parsedPublicKey.key),
      {
        name: "ECDSA",
        namedCurve: ecdsaParams.webCryptoCurveName,
      },
      false,
      ["verify"],
    );
    const ecdsaSignature = formatSshEcdsaSignature(
      parsedSignature.signature,
      ecdsaParams.coordinateLength,
    );

    return window.crypto.subtle.verify(
      {
        name: "ECDSA",
        hash: ecdsaParams.hash,
      },
      cryptoKey,
      bytesToArrayBuffer(ecdsaSignature),
      bytesToArrayBuffer(signedPayload),
    );
  }

  if (
    parsedPublicKey.type === SSH_SK_ED25519_KEY_TYPE &&
    parsedSignature.signatureType === SSH_SK_ED25519_KEY_TYPE
  ) {
    const securityKeySignature = readSecurityKeySignature(parsedSignature.signature);

    if (securityKeySignature.signatureType !== SSH_SK_ED25519_KEY_TYPE) {
      return false;
    }

    const securityKeySignedPayload = await createSecurityKeySignedPayload(
      parsedPublicKey.application,
      signedPayload,
    );
    return verifyEd25519(
      parsedPublicKey.key,
      securityKeySignature.signatureBlob,
      securityKeySignedPayload.createPayload(
        securityKeySignature.signatureFlags,
        securityKeySignature.signatureCounter,
      ),
    );
  }

  if (
    parsedPublicKey.type === SSH_SK_ECDSA_KEY_TYPE &&
    parsedSignature.signatureType === SSH_SK_ECDSA_KEY_TYPE
  ) {
    const securityKeySignature = readSecurityKeySignature(parsedSignature.signature);

    if (securityKeySignature.signatureType !== SSH_SK_ECDSA_KEY_TYPE) {
      return false;
    }

    const securityKeySignedPayload = await createSecurityKeySignedPayload(
      parsedPublicKey.application,
      signedPayload,
    );
    const cryptoKey = await window.crypto.subtle.importKey(
      "raw",
      bytesToArrayBuffer(parsedPublicKey.key),
      {
        name: "ECDSA",
        namedCurve: "P-256",
      },
      false,
      ["verify"],
    );
    const ecdsaSignature = formatSshEcdsaSignature(securityKeySignature.signatureBlob, 32);

    return window.crypto.subtle.verify(
      {
        name: "ECDSA",
        hash: "SHA-256",
      },
      cryptoKey,
      bytesToArrayBuffer(ecdsaSignature),
      bytesToArrayBuffer(
        securityKeySignedPayload.createPayload(
          securityKeySignature.signatureFlags,
          securityKeySignature.signatureCounter,
        ),
      ),
    );
  }

  return false;
}
