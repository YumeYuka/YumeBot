import { verifierRegistry } from "./registry";
import SshSignatureVerifier from "./SshSignatureVerifier";
import MihoyoVerifier from "./MihoyoVerifier";

verifierRegistry.register({
  id: "mihoyo",
  title: "查 MiHoYo 成分",
  description: "支持 MiHoYo 4 款游戏，中等活跃水平玩家以上",
  component: MihoyoVerifier,
});

verifierRegistry.register({
  id: "ssh-signature",
  title: "GitHub SSH 验证",
  description: "用 GitHub SSH 密钥签名随机挑战验证身份",
  component: SshSignatureVerifier,
});
