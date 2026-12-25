import { verifierRegistry } from "./registry";
import SshSignatureVerifier from "./SshSignatureVerifier";
import CoreDevLinksVerifier from "./CoreDevLinksVerifier";
import QuizVerifier from "./QuizVerifier";

verifierRegistry.register({
  id: "ssh-signature",
  title: "GitHub SSH 验证",
  description: "使用 GitHub SSH 密钥签名验证身份",
  component: SshSignatureVerifier,
});

verifierRegistry.register({
  id: "core-dev-links",
  title: "OOM WG 信息验证",
  description: "列举 2 个 Core dev 主页并填写 OOM WG apex 域名",
  component: CoreDevLinksVerifier,
});

verifierRegistry.register({
  id: "quiz",
  title: "Galgame 成分验证",
  description: "完成 10 道 Galgame 看图题，答对至少 7 题即可通过",
  component: QuizVerifier,
});
