import {
  expandViewport,
  init,
  miniAppReady,
  mountMiniAppSync,
  mountViewport,
  restoreInitData,
  sendData,
} from "@telegram-apps/sdk";

export type TelegramVerificationPayload =
  | {
      schemaVersion: 1;
      event: "github_join_request_verified";
      githubUsername: string;
      sshSignature: string;
    }
  | { schemaVersion: 1; event: "mihoyo_uid_verified"; verifiedAt: string };

export function initializeTelegramMiniApp() {
  try {
    init();
    restoreInitData();

    if (mountMiniAppSync.isAvailable()) {
      mountMiniAppSync();
    }

    if (miniAppReady.isAvailable()) {
      miniAppReady();
    }

    if (mountViewport.isAvailable()) {
      void mountViewport().then(() => {
        if (expandViewport.isAvailable()) {
          expandViewport();
        }
      });
    }

    return sendData.isAvailable();
  } catch {
    return false;
  }
}

export function getVerificationSession() {
  const params = new URLSearchParams(window.location.search);
  const challenge = params.get("verification_challenge") ?? "";
  return {
    challenge: /^YumeBot:[0-9a-f]{32}$/.test(challenge) ? challenge : "",
    expiresAt: Number(params.get("verification_expires_at")),
  };
}

export function sendTelegramVerification(payload: TelegramVerificationPayload) {
  const { challenge, expiresAt } = getVerificationSession();
  if (!challenge || !sendData.isAvailable()) {
    throw new Error("请从机器人私聊的聊天键盘打开验证页面，才能提交结果。");
  }
  if (expiresAt > 0 && Date.now() >= expiresAt) {
    throw new Error("入群验证已超时，请重新申请加入后重试。");
  }
  const data = JSON.stringify({ ...payload, challenge });
  if (new TextEncoder().encode(data).length > 4096) {
    throw new Error("提交内容超过 Telegram 大小限制，请检查是否只粘贴了完整的签名块。");
  }
  sendData(data);
}
