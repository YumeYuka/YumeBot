import { useEffect, useRef, useState } from "react";
import { Steps } from "@mintlify/components";
import { games, loginOptions, completionEvent, type Game } from "../../domain/login";
import { prepareLogin, regionsAvailable } from "../../services/mihoyo";
import { sendTelegramVerification } from "../../services/telegramMiniApp";
import type { VerifierProps } from "./types";

export default function MihoyoVerifier({ onVerified, verified, verifierSelector }: VerifierProps) {
  const [game, setGame] = useState<Game>(games[0]);
  const [isSea, setSea] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const session = useRef<AbortController | null>(null);

  useEffect(() => () => session.current?.abort(), []);

  function reset() {
    session.current?.abort();
    setMessage("");
    setLoading(false);
  }

  async function login() {
    reset();
    const controller = new AbortController();
    session.current = controller;
    setLoading(true);
    try {
      const options = loginOptions(game, isSea);
      if (!(await regionsAvailable(options, controller.signal))) {
        if (!controller.signal.aborted)
          setMessage("当前页面无法读取游戏服务器列表，请稍后重试或切换到 GitHub SSH 验证。");
        return;
      }
      const sdk = await prepareLogin(options);
      if (controller.signal.aborted) return;
      controller.signal.addEventListener("abort", () => sdk.hideUid(), { once: true });
      // The official component handles all input. Ignore the returned role object.
      const done = sdk.show();
      setLoading(false);
      await done;
      if (controller.signal.aborted) return;
      onVerified();
      const sent = sendTelegramVerification(completionEvent());
      setMessage(
        sent
          ? "已提交验证结果，请返回 Telegram 查看。"
          : "已完成登录。浏览器预览不会提交入群验证。",
      );
    } catch {
      if (!controller.signal.aborted) setMessage("登录组件未能打开，请检查网络后重试。");
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <form
      className="verify-form mihoyo-form"
      onSubmit={(event) => {
        event.preventDefault();
        void login();
      }}
    >
      <div className="verifier-header">
        <h2 className="verifier-title">米哈游 UID 验证</h2>
        <div className="verifier-header-selector">{verifierSelector}</div>
      </div>
      <p className="field-help">任选一款游戏登录即可，无需绑定角色。</p>
      <div className="verifier-mobile-selector">{verifierSelector}</div>
      <Steps>
        <Steps.Item title="选择区服">
          <div className="game-options">
            {["国服", "国际服"].map((name, i) => (
              <button
                type="button"
                key={name}
                aria-pressed={isSea === (i === 1)}
                disabled={verified}
                onClick={() => {
                  reset();
                  setSea(i === 1);
                }}
              >
                {name}
              </button>
            ))}
          </div>
        </Steps.Item>
        <Steps.Item title="选择游戏">
          <div className="game-options">
            {games.map((item) => (
              <button
                type="button"
                key={item.id}
                aria-pressed={game.id === item.id}
                disabled={verified}
                onClick={() => {
                  reset();
                  setGame(item);
                }}
              >
                {item.name}
              </button>
            ))}
          </div>
        </Steps.Item>
        <Steps.Item title="登录验证">
          <p className="field-help">选择服务器，填写 UID 和{game.level}，再输入验证码。</p>
          <button
            disabled={loading || verified}
            className={`primary-button ${verified ? "success" : ""}`}
            type="submit"
          >
            {verified ? "登录成功" : loading ? "正在加载…" : "打开米哈游登录"}
          </button>
          {message && (
            <p className="field-help" role="status">
              {message}
            </p>
          )}
        </Steps.Item>
      </Steps>
    </form>
  );
}
