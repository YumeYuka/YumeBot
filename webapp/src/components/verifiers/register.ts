import { verifierRegistry } from "./registry";
import SshSignatureVerifier from "./SshSignatureVerifier";
import MihoyoVerifier from "./MihoyoVerifier";

verifierRegistry.register({
  id: "mihoyo",
  title: "米哈游 UID 验证",
  description: "使用游戏角色 UID 和短信验证码登录",
  component: MihoyoVerifier,
});

verifierRegistry.register({
  id: "ssh-signature",
  title: "GitHub SSH 验证",
  description: "使用 GitHub SSH 密钥签名验证身份",
  component: SshSignatureVerifier,
});
