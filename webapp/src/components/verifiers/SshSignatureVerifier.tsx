import { useEffect, useState } from "react";
import { useVerificationStore } from "../../stores/verification";
import {
  fetchGitHubPublicKeys,
  isValidGitHubUsername,
  normalizeUsername,
} from "../../services/githubKeys";
import {
  getTelegramLaunchUser,
  getTelegramStartParam,
  sendTelegramVerification,
} from "../../services/telegramMiniApp";
import { parseSshSignature, SSH_SIGNATURE_BEGIN, verifySshSignature } from "../../domain/ssh";
import { CodeBlock, CodeGroup, Steps, Tooltip } from "@mintlify/components";
import VerifierLayout from "./VerifierLayout";
import VerificationButton from "./VerificationButton";
import type { VerifierProps } from "./types";

const DEFAULT_VALIDITY_MINUTES = 10;
const MILLISECONDS_PER_MINUTE = 60_000;

export default function SshSignatureVerifier({
  title,
  onVerified,
  verified,
  verifierSelector,
}: VerifierProps) {
  const { challenge, challengeCreatedAt, generateChallenge } = useVerificationStore();

  const [githubUsername, setGithubUsername] = useState("");
  const [signature, setSignature] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [statusText, setStatusText] = useState("");

  const normalizedUsername = normalizeUsername(githubUsername);
  const hasUsernameFormatError =
    normalizedUsername.length > 0 && !isValidGitHubUsername(normalizedUsername);
  const hasSignatureFormatError =
    signature.trim().length > 0 && !signature.includes(SSH_SIGNATURE_BEGIN);

  const signingCommand = `echo "${challenge}" | ssh-keygen -Y sign -f ~/.ssh/id_ed25519 -n file -`;
  const signingCommandPowerShell = `"${challenge}" | ssh-keygen -Y sign -f $HOME/.ssh/id_ed25519 -n file -`;

  useEffect(() => {
    generateChallenge();
  }, [generateChallenge]);

  const canVerify =
    normalizedUsername.length > 0 &&
    !hasUsernameFormatError &&
    !hasSignatureFormatError &&
    signature.trim().length > 0 &&
    Boolean(challenge) &&
    status !== "loading";

  const verifySignature = async () => {
    try {
      const validityMs = DEFAULT_VALIDITY_MINUTES * MILLISECONDS_PER_MINUTE;
      if (!challengeCreatedAt || Date.now() - challengeCreatedAt > validityMs) {
        throw new Error("随机内容已过期，请重新生成");
      }

      setStatus("loading");
      setStatusText("验证中");

      const keys = await fetchGitHubPublicKeys(normalizedUsername);
      setGithubUsername(normalizedUsername);

      const parsedSignature = parseSshSignature(signature);
      let isValid = false;

      for (const key of keys) {
        isValid =
          (await verifySshSignature(key, parsedSignature, challenge)) ||
          (await verifySshSignature(key, parsedSignature, `${challenge}\n`)) ||
          (await verifySshSignature(key, parsedSignature, `${challenge}\r\n`));
        if (isValid) break;
      }

      if (!isValid) {
        throw new Error("签名校验未通过");
      }

      const telegramUser = getTelegramLaunchUser();
      sendTelegramVerification({
        schemaVersion: 1,
        event: "github_join_request_verified",
        githubUsername: normalizedUsername,
        challenge,
        verifiedAt: new Date().toISOString(),
        telegramStartParam: getTelegramStartParam(),
        telegramUserId: telegramUser ? String(telegramUser.id) : undefined,
      });

      onVerified();
      setStatus("idle");
      setStatusText("");
    } catch (error) {
      setStatus("error");
      setStatusText(error instanceof Error ? error.message : "签名校验失败");
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void verifySignature();
      }}
    >
      <VerifierLayout
        title={title}
        verifierSelector={verifierSelector}
        intro={
          <>
            使用 GitHub 账号绑定的 SSH
            密钥对页面生成的随机挑战进行签名，签名验证通过即可证明你拥有该 GitHub
            账号。开始前请先完成
            <Tooltip
              title="SSH 环境配置"
              description="开始验证前，请先确认你已在本机生成 SSH 密钥，并将公钥添加到 GitHub 账号"
              cta="查看 GitHub SSH 配置指南"
              href="https://docs.github.com/zh/authentication/connecting-to-github-with-ssh/generating-a-new-ssh-key-and-adding-it-to-the-ssh-agent"
            >
              SSH 环境配置
            </Tooltip>
            ；验证过程只在本机签名，不会上传私钥。
          </>
        }
      >
        <Steps.Item title="输入 GitHub 用户名">
          <p className="field-help">
            填写你的 GitHub 用户名（不带 @），我们会读取该账号公开的 SSH 公钥用于验签。
          </p>
          <input
            value={githubUsername}
            onChange={(e) => setGithubUsername(e.target.value)}
            autoComplete="username"
            className={hasUsernameFormatError ? "invalid" : ""}
            placeholder="GitHub username"
            type="text"
          />
        </Steps.Item>

        <Steps.Item title="用 SSH 私钥签名随机挑战">
          <p className="field-help">
            下方命令已包含当前随机挑战（10
            分钟内有效，过期请刷新页面重新生成）。请将命令中的私钥路径替换为你本机真实的 SSH
            私钥路径，在终端执行后复制终端输出的签名结果。
          </p>
          <CodeGroup dropdown initialSelectedTab={0}>
            <CodeBlock filename="Bash" icon="terminal" language="bash">
              {signingCommand}
            </CodeBlock>
            <CodeBlock filename="PowerShell" icon="terminal" language="powershell">
              {signingCommandPowerShell}
            </CodeBlock>
          </CodeGroup>
        </Steps.Item>

        <Steps.Item title="粘贴 SSH 签名结果">
          <p className="field-help">
            将终端输出的完整签名（以 -----BEGIN SSH SIGNATURE----- 开头）粘贴到下方文本框。
          </p>
          <textarea
            value={signature}
            onChange={(e) => setSignature(e.target.value)}
            className={hasSignatureFormatError ? "invalid" : ""}
            placeholder="-----BEGIN SSH SIGNATURE-----"
            rows={3}
          />
        </Steps.Item>

        <Steps.Item title="提交验证">
          <p className="field-help">确认用户名和签名无误后提交验证。</p>
          <VerificationButton
            verified={verified}
            checking={status === "loading"}
            canVerify={canVerify}
          >
            验证签名
          </VerificationButton>
          {status === "error" && <p className="error-text">{statusText}</p>}
        </Steps.Item>
      </VerifierLayout>
    </form>
  );
}
