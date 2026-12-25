import { expect, test } from "vite-plus/test";
import {
  isSupportedRsaSignatureType,
  isVerifiableSshKeyType,
  SSH_ED25519_KEY_TYPE,
  SSH_RSA_KEY_TYPE,
  SSH_SK_ECDSA_KEY_TYPE,
  SSH_SK_ED25519_KEY_TYPE,
} from "./ssh";

test("recognizes browser-verifiable SSH key types", () => {
  expect(isVerifiableSshKeyType(SSH_ED25519_KEY_TYPE)).toBe(true);
  expect(isVerifiableSshKeyType(SSH_RSA_KEY_TYPE)).toBe(true);
  expect(isVerifiableSshKeyType("ecdsa-sha2-nistp256")).toBe(true);
  expect(isVerifiableSshKeyType("ecdsa-sha2-nistp384")).toBe(true);
  expect(isVerifiableSshKeyType("ecdsa-sha2-nistp521")).toBe(true);
  expect(isVerifiableSshKeyType(SSH_SK_ED25519_KEY_TYPE)).toBe(true);
  expect(isVerifiableSshKeyType(SSH_SK_ECDSA_KEY_TYPE)).toBe(true);
});

test("rejects unsupported SSH key types", () => {
  expect(isVerifiableSshKeyType("ssh-dss")).toBe(false);
});

test("supports RSA SHA-2 signature types", () => {
  expect(isSupportedRsaSignatureType("rsa-sha2-256")).toBe(true);
  expect(isSupportedRsaSignatureType("rsa-sha2-512")).toBe(true);
});

test("rejects legacy RSA SHA-1 signature type", () => {
  expect(isSupportedRsaSignatureType("ssh-rsa")).toBe(false);
});
