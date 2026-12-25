import { init, miniAppReady, sendData } from "@telegram-apps/sdk";
import type { LoginTicket } from "../domain/login";

export function initializeTelegramMiniApp() {
  try {
    init();
    if (miniAppReady.isAvailable()) miniAppReady();
    return sendData.isAvailable();
  } catch {
    return false;
  }
}

type SshProof = {
  event: "github_ssh_signature";
  state: string;
  githubUsername: string;
  signature: string;
};

export function submitVerification(ticket: LoginTicket | SshProof) {
  if (!sendData.isAvailable()) return false;
  sendData(JSON.stringify(ticket));
  return true;
}
