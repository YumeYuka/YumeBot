import type { PublicKeyRecord } from "../types";
import { isVerifiableSshKeyType } from "../domain/ssh";

const GITHUB_USERNAME_PATTERN = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;

type GitHubPublicKeyResponse = {
  id: number;
  key: string;
};

export function normalizeUsername(username: string) {
  return username.trim().replace(/^@/, "");
}

export function isValidGitHubUsername(username: string) {
  return GITHUB_USERNAME_PATTERN.test(username);
}

export function assertGitHubUsername(username: string) {
  if (!isValidGitHubUsername(username)) {
    throw new Error("GitHub 用户名格式不正确");
  }
}

export async function fetchGitHubPublicKeys(githubUsername: string): Promise<PublicKeyRecord[]> {
  const normalizedUsername = normalizeUsername(githubUsername);

  assertGitHubUsername(normalizedUsername);

  const publicKeysResponse = await fetch(
    `https://api.github.com/users/${encodeURIComponent(normalizedUsername)}/keys`,
    {
      headers: { Accept: "application/vnd.github+json" },
    },
  );

  if (!publicKeysResponse.ok) {
    throw new Error("未能读取 GitHub 公钥");
  }

  const publicKeysJson = (await publicKeysResponse.json()) as GitHubPublicKeyResponse[];
  const publicKeys = publicKeysJson
    .filter((publicKey) => publicKey.key.trim().length > 0)
    .map((publicKey) => {
      const keyValue = publicKey.key.trim();
      const keyType = keyValue.split(/\s+/, 1)[0] ?? "unknown";

      return {
        id: `${keyType}-${publicKey.id}`,
        key: keyValue,
        type: keyType,
        canVerify: isVerifiableSshKeyType(keyType),
      };
    });

  if (publicKeys.length === 0) {
    throw new Error("该 GitHub 用户没有公开 SSH 公钥");
  }

  const verifiableKeys = publicKeys.filter((publicKey) => publicKey.canVerify);

  if (verifiableKeys.length === 0) {
    throw new Error("没有找到可在浏览器内校验的 GitHub SSH 公钥");
  }

  return verifiableKeys;
}
