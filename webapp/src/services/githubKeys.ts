const GITHUB_USERNAME_PATTERN = /^[a-z\d](?:[a-z\d-]{0,37}[a-z\d])?$/i;

export function normalizeUsername(username: string) {
  return username.trim().replace(/^@/, "");
}

export function isValidGitHubUsername(username: string) {
  return GITHUB_USERNAME_PATTERN.test(username);
}
