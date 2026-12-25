import { useState } from "react";
import {
  fetchGitHubPublicKeys,
  isValidGitHubUsername,
  normalizeUsername,
} from "../../services/githubKeys";
import { submitVerification } from "../../services/telegramMiniApp";
import { parseSshSignature, verifySshSignature } from "../../domain/ssh";

export default function SshSignatureVerifier({
  state,
  onSubmit,
}: {
  state?: string;
  onSubmit: () => void;
}) {
  const [username, setUsername] = useState("");
  const [signature, setSignature] = useState("");
  const [shell, setShell] = useState("Bash");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);
  const githubUsername = normalizeUsername(username);
  const challenge = "YumeBot:" + state;
  const command =
    shell === "Bash"
      ? `echo "${challenge}" | ssh-keygen -Y sign -f ~/.ssh/id_ed25519 -n yumebot -`
      : `"${challenge}" | ssh-keygen -Y sign -f $HOME/.ssh/id_ed25519 -n yumebot -`;

  async function verify() {
    if (!state || busy) return;
    setBusy(true);
    setError("");
    try {
      const signed = signature.trim();
      const parsed = parseSshSignature(signed);
      if (parsed.namespace !== "yumebot") throw new Error("请使用本页的命令重新签名。");
      const keys = await fetchGitHubPublicKeys(githubUsername);
      for (const key of keys) {
        for (const ending of ["\n", "\r\n"]) {
          if (await verifySshSignature(key, parsed, challenge + ending)) {
            if (
              !submitVerification({
                event: "github_ssh_signature",
                state,
                githubUsername,
                signature: signed,
              })
            ) {
              throw new Error("请从 Telegram 机器人的验证按钮进入。");
            }
            onSubmit();
            return;
          }
        }
      }
      throw new Error("签名不匹配，请确认使用了该 GitHub 账号的密钥和本次命令。");
    } catch (err) {
      setError(err instanceof Error ? err.message : "验签失败，请重试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        void verify();
      }}
    >
      <label>
        GitHub 用户名
        <input
          disabled={busy}
          value={username}
          maxLength={40}
          placeholder="GitHub username"
          onChange={(event) => setUsername(event.target.value)}
          autoComplete="username"
        />
      </label>
      <div className="row">
        <label htmlFor="shell">在本机终端签名</label>
        <select
          id="shell"
          value={shell}
          onChange={(event) => {
            setShell(event.target.value);
            setCopied(false);
          }}
        >
          <option>Bash</option>
          <option>PowerShell</option>
        </select>
      </div>
      <small>请将命令中的路径替换为 GitHub 公钥对应的私钥路径。私钥只在本机使用。</small>
      {state && (
        <>
          <code>{command}</code>
          <button
            type="button"
            className="copy"
            onClick={() => {
              if (!navigator.clipboard) {
                setError("请手动复制命令。");
                return;
              }
              void navigator.clipboard.writeText(command).then(
                () => setCopied(true),
                () => setError("请手动复制命令。"),
              );
            }}
          >
            {copied ? "已复制" : "复制命令"}
          </button>
        </>
      )}
      <label>
        粘贴完整的 SSH 签名
        <textarea
          disabled={busy}
          rows={4}
          value={signature}
          maxLength={3600}
          placeholder="-----BEGIN SSH SIGNATURE-----"
          spellCheck={false}
          onChange={(event) => setSignature(event.target.value)}
        />
      </label>
      {error && <small role="alert">{error}</small>}
      <button
        type="submit"
        className="primary"
        disabled={!state || busy || !isValidGitHubUsername(githubUsername) || !signature.trim()}
      >
        {busy ? "正在验签…" : "验证签名并提交"}
      </button>
    </form>
  );
}
