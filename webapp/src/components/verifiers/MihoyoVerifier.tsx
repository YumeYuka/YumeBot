import { useEffect, useEffectEvent, useMemo, useRef, useState } from "react";
import { Steps } from "@mintlify/components";
import {
  bundledRegions,
  completionEvent,
  games,
  loginOptions,
  type Game,
  type Region,
} from "../../domain/login";
import { loadRegions, mountLogin } from "../../services/mihoyo";
import { sendTelegramVerification } from "../../services/telegramMiniApp";
import VerifierLayout from "./VerifierLayout";
import type { VerifierProps } from "./types";

type Options = ReturnType<typeof loginOptions>;

const serverHints: Record<string, string> = {
  hk4e_cn: "TapTap 或 PSN 账号选「天空岛」，哔哩哔哩或小米账号选「世界树」。",
  hkrpg_cn: "TapTap 账号选「星穹列车」，哔哩哔哩账号选「无名客」。",
};

function GameLogin({
  options,
  server,
  onVerified,
}: {
  options: Options;
  server: Region;
  onVerified: () => void;
}) {
  const host = useRef<HTMLDivElement>(null);
  const feedback = useRef<HTMLParagraphElement>(null);
  const complete = useEffectEvent(onVerified);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [attempt, setAttempt] = useState(0);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (notice) feedback.current?.scrollIntoView({ block: "nearest" });
  }, [notice]);

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const timeout = window.setTimeout(() => {
      controller.abort();
      setStatus("error");
    }, 15000);

    void mountLogin(
      host.current!,
      options,
      server,
      signal,
      () => {
        clearTimeout(timeout);
        setStatus("ready");
      },
      setNotice,
    )
      .then(() => {
        if (!signal.aborted) complete();
      })
      .catch(() => {
        clearTimeout(timeout);
        if (!signal.aborted) setStatus("error");
      });

    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [options, server, attempt]);

  return (
    <>
      <div className="game-login" ref={host} />
      {status === "ready" && notice && (
        <p ref={feedback} className="field-help login-notice" role="status">
          {notice}
        </p>
      )}
      {status === "loading" && (
        <p className="field-help" role="status">
          正在加载登录表单…
        </p>
      )}
      {status === "error" && (
        <button
          type="button"
          className="primary-button"
          onClick={() => {
            setNotice("");
            setStatus("loading");
            setAttempt(attempt + 1);
          }}
        >
          重新加载登录表单
        </button>
      )}
    </>
  );
}

export default function MihoyoVerifier({
  title,
  onVerified,
  verified,
  verifierSelector,
}: VerifierProps) {
  const [game, setGame] = useState<Game>(games[0]);
  const [isSea, setSea] = useState(false);
  const options = useMemo(() => loginOptions(game, isSea), [game, isSea]);
  const [regions, setRegions] = useState(() => bundledRegions(options.gameBiz));
  const [server, setServer] = useState(regions[0]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    void loadRegions(options, controller.signal).then((list) => {
      if (controller.signal.aborted) return;
      setRegions(list);
      setServer((current) =>
        list.some((item) => item.region === current.region) ? current : list[0],
      );
    });
    return () => controller.abort();
  }, [options]);

  function selectGame(nextGame: Game, sea: boolean) {
    const list = bundledRegions(loginOptions(nextGame, sea).gameBiz);
    setGame(nextGame);
    setSea(sea);
    setRegions(list);
    setServer(list[0]);
  }

  function complete() {
    onVerified();
    try {
      const sent = sendTelegramVerification(completionEvent());
      setMessage(sent ? "已提交验证结果，请返回 Telegram 查看。" : "浏览器预览不会提交入群验证。");
    } catch {
      setMessage("提交失败，请从 Telegram 重新打开验证页面。");
    }
  }

  return (
    <VerifierLayout
      title={title}
      verifierSelector={verifierSelector}
      intro="任选一款游戏，使用米哈游官方登录完成入群验证。"
    >
      <Steps.Item title="选择游戏和区服">
        <div className="game-fields">
          <label>
            <span className="field-help">游戏</span>
            <select
              value={game.id}
              disabled={verified}
              onChange={(event) =>
                selectGame(games.find((item) => item.id === event.target.value) ?? games[0], isSea)
              }
            >
              {games.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-help">区服</span>
            <select
              value={isSea ? "os" : "cn"}
              disabled={verified}
              onChange={(event) => selectGame(game, event.target.value === "os")}
            >
              <option value="cn">国服</option>
              <option value="os">国际服</option>
            </select>
          </label>
        </div>
      </Steps.Item>
      <Steps.Item title="选择服务器">
        {serverHints[options.gameBiz] && (
          <p className="field-help">{serverHints[options.gameBiz]}</p>
        )}
        <fieldset className="game-servers" aria-label="服务器" disabled={verified}>
          {regions.map((item) => (
            <label key={item.region}>
              <input
                type="radio"
                name="region"
                value={item.region}
                checked={server.region === item.region}
                onChange={() => setServer(item)}
              />
              {item.region_name}
            </label>
          ))}
        </fieldset>
      </Steps.Item>
      <Steps.Item title={verified ? "验证成功" : "填写角色信息和验证码"}>
        {verified ? (
          <p role="status" className="field-help">
            {message}
          </p>
        ) : (
          <>
            <p className="field-help">
              打开{game.menu}，查看角色 UID 和{game.level}。
            </p>
            <GameLogin
              key={options.gameBiz + server.region}
              options={options}
              server={server}
              onVerified={complete}
            />
          </>
        )}
      </Steps.Item>
    </VerifierLayout>
  );
}
