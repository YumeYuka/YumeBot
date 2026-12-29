import { afterEach, expect, test, vi } from "vite-plus/test";
import { sendTelegramVerification } from "./telegramMiniApp";

const sendData = vi.hoisted(() => Object.assign(vi.fn(), { isAvailable: vi.fn() }));
vi.mock("@telegram-apps/sdk", () => ({ sendData }));

const challenge = "YumeBot:0123456789abcdef0123456789abcdef";
const proof = {
  schemaVersion: 1,
  event: "github_join_request_verified",
  githubUsername: "test-user",
  sshSignature: "signature",
} as const;

function openPage(search: string, canSend: boolean) {
  vi.stubGlobal("window", { location: { search } });
  sendData.isAvailable.mockReturnValue(canSend);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetAllMocks();
});

test("submits the signature and the bot's challenge from the reply keyboard", () => {
  openPage(`?verification_challenge=${challenge}`, true);
  sendTelegramVerification(proof);
  expect(sendData).toHaveBeenCalledWith(JSON.stringify({ ...proof, challenge }));
});

test("rejects a page without a bot-issued challenge or an available Telegram bridge", () => {
  openPage("", true);
  expect(() => sendTelegramVerification(proof)).toThrow("机器人私聊");
  openPage(`?verification_challenge=${challenge}`, false);
  expect(() => sendTelegramVerification(proof)).toThrow("机器人私聊");
  expect(sendData).not.toHaveBeenCalled();
});

test("rejects expired and oversized submissions", () => {
  openPage(`?verification_challenge=${challenge}&verification_expires_at=1`, true);
  expect(() => sendTelegramVerification(proof)).toThrow("已超时");
  openPage(`?verification_challenge=${challenge}`, true);
  expect(() => sendTelegramVerification({ ...proof, sshSignature: "测".repeat(1500) })).toThrow(
    "大小限制",
  );
  expect(sendData).not.toHaveBeenCalled();
});
