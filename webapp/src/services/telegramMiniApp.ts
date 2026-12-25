import {
  closeMiniApp,
  expandViewport,
  init,
  miniAppReady,
  mountMiniAppSync,
  mountViewport,
  initDataStartParam,
  initDataUser,
  restoreInitData,
  sendData,
} from "@telegram-apps/sdk";

export type TelegramVerificationPayload =
  | {
      schemaVersion: 1;
      event: "github_join_request_verified";
      githubUsername?: string;
      challenge: string;
      verifiedAt: string;
      telegramStartParam?: string;
      telegramUserId?: string;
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

export function getTelegramLaunchUser() {
  try {
    return initDataUser();
  } catch {
    return undefined;
  }
}

export function getTelegramStartParam() {
  try {
    return initDataStartParam();
  } catch {
    return undefined;
  }
}

export function sendTelegramVerification(payload: TelegramVerificationPayload) {
  if (!sendData.isAvailable()) {
    return false;
  }

  sendData(JSON.stringify(payload));
  if (closeMiniApp.isAvailable()) {
    closeMiniApp();
  }
  return true;
}
