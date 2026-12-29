import { useState } from "react";
import { isValidGitHubUsername, normalizeUsername } from "../../services/githubKeys";
import { getVerificationSession, sendTelegramVerification } from "../../services/telegramMiniApp";
import { CodeBlock, CodeGroup, Steps, Tooltip } from "@mintlify/components";
import VerifierLayout from "./VerifierLayout";
import VerificationButton from "./VerificationButton";
import type { VerifierProps } from "./types";

const SSH_SIGNATURE_BEGIN = "-----BEGIN SSH SIGNATURE-----";

export default function SshSignatureVerifier({ title, verifierSelector }: VerifierProps) {
  const { challenge } = getVerificationSession();

  const [githubUsername, setGithubUsername] = useState("");
  const [signature, setSignature] = useState("");
  const [status, setStatus] = useState<"idle" | "submitted" | "error">("idle");
  const [statusText, setStatusText] = useState("");

  const normalizedUsername = normalizeUsername(githubUsername);
  const hasUsernameFormatError =
    normalizedUsername.length > 0 && !isValidGitHubUsername(normalizedUsername);
  const hasSignatureFormatError =
    signature.trim().length > 0 && !signature.includes(SSH_SIGNATURE_BEGIN);

  const signingCommand = `echo "${challenge}" | ssh-keygen -Y sign -f ~/.ssh/id_ed25519 -n file -`;
  const signingCommandPowerShell = `"${challenge}" | ssh-keygen -Y sign -f $HOME/.ssh/id_ed25519 -n file -`;

  const canVerify =
    normalizedUsername.length > 0 &&
    !hasUsernameFormatError &&
    !hasSignatureFormatError &&
    signature.trim().length > 0 &&
    Boolean(challenge) &&
    status !== "submitted";

  const submitSignature = () => {
    try {
      sendTelegramVerification({
        schemaVersion: 1,
        event: "github_join_request_verified",
        githubUsername: normalizedUsername,
        sshSignature: signature.trim().replace(/\r\n/g, "\n"),
      });

      setStatus("submitted");
    } catch (error) {
      setStatus("error");
      setStatusText(error instanceof Error ? error.message : "签名校验失败");
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (canVerify) submitSignature();
      }}
    >
      <VerifierLayout
        title={title}
        verifierSelector={verifierSelector}
        intro={
          <>
            使用 GitHub 账号绑定的 SSH 密钥对机器人提供的挑战进行签名，签名验证通过即可证明你拥有该
            GitHub 账号。开始前请先完成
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
            {challenge
              ? "请在入群验证时限内执行下方命令。将私钥路径替换为你本机的 SSH 私钥路径，然后复制终端输出的签名。"
              : "请从机器人私聊的聊天键盘点「打开验证页面」获取挑战。"}
          </p>
          {challenge && (
            <CodeGroup dropdown initialSelectedTab={0}>
              <CodeBlock filename="Bash" icon="terminal" language="bash">
                {signingCommand}
              </CodeBlock>
              <CodeBlock filename="PowerShell" icon="terminal" language="powershell">
                {signingCommandPowerShell}
              </CodeBlock>
            </CodeGroup>
          )}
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
          <p className="field-help">提交后，请在机器人私聊中查看验签和入群结果。</p>
          <VerificationButton verified={false} checking={false} canVerify={canVerify}>
            {status === "submitted" ? "已提交" : "提交签名"}
          </VerificationButton>
          {status === "error" && <p className="error-text">{statusText}</p>}
        </Steps.Item>
      </VerifierLayout>
    </form>
  );
}
