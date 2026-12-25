import { verifierRegistry } from "./registry";
import SshSignatureVerifier from "./SshSignatureVerifier";
import MihoyoVerifier from "./MihoyoVerifier";

verifierRegistry.register({
  id: "mihoyo",
  title: "米哈游登录",
  description: "使用游戏 UID 和验证码登录",
  component: MihoyoVerifier,
});

verifierRegistry.register({
  id: "ssh-signature",
  title: "GitHub SSH 验证",
  description: "使用 GitHub SSH 密钥签名验证身份",
  component: SshSignatureVerifier,
});
