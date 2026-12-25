import { useEffect, useMemo, useState } from "react";
import { Steps } from "@mintlify/components";
import { bundledRegions, games, regionQuery, type Game } from "../../domain/login";
import { loadRegions } from "../../services/mihoyo";
import VerifierLayout from "./VerifierLayout";
import type { VerifierProps } from "./types";

const serverHints: Record<string, string> = {
  hk4e_cn: "TapTap 或 PSN 账号选「天空岛」，哔哩哔哩或小米账号选「世界树」。",
  hkrpg_cn: "TapTap 账号选「星穹列车」，哔哩哔哩账号选「无名客」。",
};

export default function MihoyoVerifier({ title, verifierSelector, selectVerifier }: VerifierProps) {
  const [game, setGame] = useState<Game>(games[0]);
  const [isSea, setSea] = useState(false);
  const options = useMemo(() => regionQuery(game, isSea), [game, isSea]);
  const [regions, setRegions] = useState(() => bundledRegions(options.game_biz));
  const [server, setServer] = useState(regions[0].region);

  useEffect(() => {
    const controller = new AbortController();
    void loadRegions(options, controller.signal).then((list) => {
      if (controller.signal.aborted) return;
      setRegions(list);
      setServer((current) =>
        list.some((item) => item.region === current) ? current : list[0].region,
      );
    });
    return () => controller.abort();
  }, [options]);

  function selectGame(nextGame: Game, sea: boolean) {
    const list = bundledRegions(regionQuery(nextGame, sea).game_biz);
    setGame(nextGame);
    setSea(sea);
    setRegions(list);
    setServer(list[0].region);
  }

  return (
    <VerifierLayout
      title={title}
      verifierSelector={verifierSelector}
      intro="米哈游验证暂不可用。你可以使用 GitHub SSH 完成入群验证。"
    >
      <Steps.Item title="选择游戏和区服">
        <div className="game-fields">
          <label>
            <span className="field-help">游戏</span>
            <select
              value={game.id}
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
              onChange={(event) => selectGame(game, event.target.value === "os")}
            >
              <option value="cn">国服</option>
              <option value="os">国际服</option>
            </select>
          </label>
        </div>
      </Steps.Item>
      <Steps.Item title="选择服务器">
        {serverHints[options.game_biz] && (
          <p className="field-help">{serverHints[options.game_biz]}</p>
        )}
        <fieldset className="game-servers" aria-label="服务器">
          {regions.map((item) => (
            <label key={item.region}>
              <input
                type="radio"
                name="region"
                value={item.region}
                checked={server === item.region}
                onChange={() => setServer(item.region)}
              />
              {item.region_name}
            </label>
          ))}
        </fieldset>
      </Steps.Item>
      <Steps.Item title="入群验证">
        <button
          type="button"
          className="primary-button"
          onClick={() => selectVerifier("ssh-signature")}
        >
          使用 GitHub SSH 验证
        </button>
      </Steps.Item>
    </VerifierLayout>
  );
}
