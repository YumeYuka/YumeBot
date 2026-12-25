import { useEffect, useMemo, useRef, useState } from "react";
import { Steps } from "@mintlify/components";
import { games, loginOptions, completionEvent, type Game } from "../../domain/login";
import { loadRegions, prepareLogin } from "../../services/mihoyo";
import { sendTelegramVerification } from "../../services/telegramMiniApp";
import type { VerifierProps } from "./types";

export default function MihoyoVerifier({ onVerified, verified, verifierSelector }: VerifierProps) {
  const [game, setGame] = useState<Game>(games[0]);
  const [isSea, setSea] = useState(false);
  const options = useMemo(() => loginOptions(game, isSea), [game, isSea]);
  const [regions, setRegions] = useState<Awaited<ReturnType<typeof loadRegions>>>();
  const [region, setRegion] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const session = useRef<AbortController | null>(null);

  useEffect(() => () => session.current?.abort(), []);

  useEffect(() => {
    const controller = new AbortController();
    setRegions(undefined);
    setRegion("");
    void loadRegions(options, controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      setRegions(result);
      setRegion(result.list[0].region);
    });
    return () => controller.abort();
  }, [options]);

  const localPreview =
    import.meta.env.DEV && regions?.local && ["127.0.0.1", "localhost"].includes(location.hostname);
  const query = new URLSearchParams({
    sea: isSea ? "os" : "cn",
    game_biz: options.gameBiz,
    region,
  });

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
        <Steps.Item title="游戏服务器">
          <select
            aria-label="游戏服务器"
            className="region-select"
            disabled={!regions || verified}
            value={region}
            onChange={(event) => {
              reset();
              setRegion(event.target.value);
            }}
          >
            {!regions && <option value="">加载中…</option>}
            {regions?.list.map((item) => (
              <option key={item.region} value={item.region}>
                {item.region_name === item.region
                  ? item.region
                  : `${item.region_name} · ${item.region}`}
              </option>
            ))}
          </select>
          <p className="field-help">
            {localPreview ? "在本机测试页填写" : "在官方窗口确认服务器，填写"} UID 和{game.level}。
          </p>
          {localPreview ? (
            <a
              className="primary-button local-login"
              href={`http://127.0.0.1:8791/?${query}`}
              referrerPolicy="no-referrer"
              target="_blank"
              rel="noopener noreferrer"
            >
              打开本机验证页
            </a>
          ) : (
            <button
              disabled={loading || verified || !region}
              className={`primary-button ${verified ? "success" : ""}`}
              type="submit"
            >
              {verified ? "登录成功" : loading ? "正在加载…" : "打开米哈游登录"}
            </button>
          )}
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
