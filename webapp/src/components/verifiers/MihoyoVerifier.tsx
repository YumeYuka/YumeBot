import { useEffect, useMemo, useRef, useState } from "react";
import { Steps, Tooltip } from "@mintlify/components";
import {
  bundledRegions,
  completionEvent,
  games,
  meetsLevelRequirement,
  MIN_MIHOYO_LEVEL,
  regionQuery,
  type Game,
  type MihoyoLoginFields,
} from "../../domain/login";
import { checkCode, loadRegions, MihoyoError, preCheck, sendCode } from "../../services/mihoyo";
import { geetestConfig, verifyGeetest } from "../../services/geetest";
import { getVerificationSession, sendTelegramVerification } from "../../services/telegramMiniApp";
import mailboxDemo from "../../assets/mailbox-demo.png";
import OtpInput from "../OtpInput";
import VerifierDropdown from "./VerifierDropdown";
import LoginCodeFields from "./LoginCodeFields";
import VerifierLayout from "./VerifierLayout";
import type { VerifierProps } from "./types";

const gameOptions = games.map((game) => ({ value: game, title: game.name }));
const zoneOptions = [
  { value: false, title: "国服" },
  { value: true, title: "国际服" },
];

const serverHints: Record<string, string> = {
  hk4e_cn: "TapTap 或 PSN 账号选「天空岛」，哔哩哔哩或小米账号选「世界树」。",
  hkrpg_cn: "TapTap 账号选「星穹列车」，哔哩哔哩账号选「无名客」。",
};

const RESEND_COOLDOWN_SECONDS = 60;

type Status = "idle" | "prechecking" | "captcha" | "sending" | "checking" | "submitted";

function messageOf(error: unknown, fallback: string) {
  return error instanceof Error && error.message ? error.message : fallback;
}

export default function MihoyoVerifier({
  title,
  onVerified,
  verified,
  verifierSelector,
}: VerifierProps) {
  const [game, setGame] = useState<Game>(games[0]);
  const [isSea, setSea] = useState(false);
  const options = useMemo(() => regionQuery(game, isSea), [game, isSea]);
  const [regions, setRegions] = useState(() => bundledRegions(options.game_biz));
  const [server, setServer] = useState(regions[0].region);
  const [uid, setUid] = useState("");
  const [level, setLevel] = useState("");
  const [code, setCode] = useState("");
  const [status, setStatus] = useState<Status>("idle");
  const [codeSent, setCodeSent] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [error, setError] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const captchaRef = useRef<HTMLDivElement>(null);
  const taskRef = useRef<AbortController | null>(null);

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

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setTimeout(() => setCooldown((value) => Math.max(0, value - 1)), 1000);
    return () => window.clearTimeout(timer);
  }, [cooldown]);

  useEffect(() => {
    if (verified) return;
    setStatus("idle");
    setCodeSent(false);
    setCode("");
    setError("");
  }, [verified]);

  useEffect(
    () => () => {
      taskRef.current?.abort();
      captchaRef.current?.replaceChildren();
    },
    [],
  );

  useEffect(() => {
    if (!previewOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPreviewOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [previewOpen]);

  const busy = status !== "idle";
  const locked = busy || verified;
  const trimmedUid = uid.trim();
  const trimmedLevel = level.trim();
  const levelValid = meetsLevelRequirement(trimmedLevel);
  const fieldsValid = /^\d{1,20}$/.test(trimmedUid) && levelValid;
  const levelTooLow = /^\d{1,3}$/.test(trimmedLevel) && !levelValid;
  const codeValid = /^\d{6}$/.test(code);

  function resetLogin(clearCooldown = false) {
    taskRef.current?.abort();
    taskRef.current = null;
    captchaRef.current?.replaceChildren();
    setStatus("idle");
    setCodeSent(false);
    setCode("");
    setError("");
    if (clearCooldown) setCooldown(0);
  }

  function selectGame(nextGame: Game, sea: boolean) {
    const list = bundledRegions(regionQuery(nextGame, sea).game_biz);
    resetLogin(true);
    setGame(nextGame);
    setSea(sea);
    setRegions(list);
    setServer(list[0].region);
  }

  function currentFields(): MihoyoLoginFields {
    return {
      sea: options.sea,
      game_biz: options.game_biz,
      region: server,
      uid: trimmedUid,
      level: trimmedLevel,
    };
  }

  async function handleRequestCode() {
    if (locked || cooldown > 0 || !fieldsValid) return;
    setError("");
    captchaRef.current?.replaceChildren();
    const controller = new AbortController();
    taskRef.current = controller;
    const fields = currentFields();
    try {
      setStatus("prechecking");
      const precheck = await preCheck(fields, controller.signal);
      if (controller.signal.aborted) return;

      let validate = null;
      if (precheck.mmtType === 1) {
        const config = precheck.geetest ? geetestConfig(precheck.geetest, fields.sea) : null;
        const container = captchaRef.current;
        if (!config || !container) throw new MihoyoError("未获取到人机验证参数，请稍后重试。");
        setStatus("captcha");
        validate = await verifyGeetest(container, config, controller.signal);
        if (controller.signal.aborted) return;
      }

      setStatus("sending");
      await sendCode(fields, precheck.sessionId, validate, controller.signal);
      if (controller.signal.aborted) return;
      taskRef.current = null;
      setStatus("idle");
      setCode("");
      setCodeSent(true);
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (caught) {
      if (controller.signal.aborted) return;
      taskRef.current = null;
      captchaRef.current?.replaceChildren();
      setStatus("idle");
      setError(messageOf(caught, "获取验证码失败，请稍后重试。"));
      if (caught instanceof MihoyoError && caught.retcode === -1008) {
        setCooldown(RESEND_COOLDOWN_SECONDS);
      }
    }
  }

  async function handleVerify() {
    if (locked || !codeSent || !codeValid) return;
    taskRef.current?.abort();
    const controller = new AbortController();
    taskRef.current = controller;
    const fields = currentFields();
    const submittedCode = code;
    try {
      setStatus("checking");
      const identity = await checkCode(fields, submittedCode, controller.signal);
      if (controller.signal.aborted) return;
      if (identity && !meetsLevelRequirement(identity.level)) {
        throw new MihoyoError(`角色等级需大于 ${MIN_MIHOYO_LEVEL} 级才能完成验证。`);
      }
      if (
        identity &&
        (identity.game_biz !== fields.game_biz ||
          identity.region !== fields.region ||
          identity.game_uid !== fields.uid ||
          String(identity.level) !== fields.level)
      ) {
        throw new MihoyoError("验证结果与填写的角色信息不一致，请重试。");
      }
      const { challenge } = getVerificationSession();
      if (challenge) {
        sendTelegramVerification(completionEvent());
      }
      taskRef.current = null;
      setStatus(challenge ? "submitted" : "idle");
      setCodeSent(false);
      setCode("");
      setError("");
      setCooldown(0);
      if (!challenge) onVerified();
    } catch (caught) {
      if (controller.signal.aborted) return;
      taskRef.current = null;
      setStatus("idle");
      setCode("");
      setError(messageOf(caught, "验证失败，请检查验证码后重试。"));
    }
  }

  let sendLabel = codeSent ? "重新发送" : "获取验证码";
  if (status === "prechecking") sendLabel = "正在获取角色信息…";
  else if (status === "captcha") sendLabel = "请完成人机验证…";
  else if (status === "sending") sendLabel = "正在发送验证码…";
  else if (cooldown > 0) sendLabel = `${cooldown} 秒后重发`;

  const feedback = (
    <>
      <div ref={captchaRef} className="geetest-slot" />
      {error && (
        <p className="error-text" role="alert">
          {error}
        </p>
      )}
    </>
  );

  const helpButton = (
    <button type="button" className="inline-link" onClick={() => setPreviewOpen(true)}>
      {codeSent ? "没收到验证码？" : "有疑问？"}
    </button>
  );
  const preview = previewOpen ? (
    <div
      className="image-preview"
      role="dialog"
      aria-modal="true"
      aria-label="游戏内邮箱示例"
      onClick={() => setPreviewOpen(false)}
    >
      <button
        type="button"
        className="image-preview-close"
        aria-label="关闭图片"
        onClick={() => setPreviewOpen(false)}
      >
        ×
      </button>
      <img
        src={mailboxDemo}
        alt="游戏内邮箱中的活动验证码示例"
        onClick={(event) => event.stopPropagation()}
      />
    </div>
  ) : null;

  return (
    <>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (verified) return;
          if (codeSent) void handleVerify();
          else void handleRequestCode();
        }}
      >
        <VerifierLayout
          title={title}
          verifierSelector={verifierSelector}
          intro={
            <>
              支持 MiHoYo 4 款游戏（原神、崩坏：星穹铁道、绝区零、崩坏3），需要
              <Tooltip
                title="活跃水平要求"
                description={`需达到中等活跃水平玩家以上：角色等级需大于 ${MIN_MIHOYO_LEVEL} 级。填写角色 UID 和对应等级后，通过官方验证码登录完成验证。`}
              >
                中等活跃水平玩家以上
              </Tooltip>
              。验证码将发送到游戏内邮箱，10 分钟内有效，每 1 分钟可获取一次。
              {!codeSent && helpButton}
            </>
          }
        >
          <Steps.Item title="选择游戏和区服">
            <div className="game-fields game-pickers">
              <VerifierDropdown
                field
                label="游戏"
                options={gameOptions}
                value={game}
                disabled={locked}
                onChange={(nextGame) => selectGame(nextGame, isSea)}
              />
              <VerifierDropdown
                field
                label="区服"
                options={zoneOptions}
                value={isSea}
                disabled={locked}
                onChange={(sea) => selectGame(game, sea)}
              />
            </div>
          </Steps.Item>
          <Steps.Item title="选择服务器">
            {serverHints[options.game_biz] && (
              <p className="field-help">{serverHints[options.game_biz]}</p>
            )}
            <fieldset className="game-servers" aria-label="服务器" disabled={locked}>
              {regions.map((item) => (
                <label key={item.region}>
                  <input
                    type="radio"
                    name="region"
                    value={item.region}
                    checked={server === item.region}
                    onChange={() => {
                      resetLogin(true);
                      setServer(item.region);
                    }}
                  />
                  {item.region_name}
                </label>
              ))}
            </fieldset>
          </Steps.Item>
          <Steps.Item title="填写角色信息">
            <p className="field-help">
              打开{game.menu}，查看
              <Tooltip
                title="角色 UID 与等级"
                description={`UID 和等级必须与游戏内角色信息一致，且等级需大于 ${MIN_MIHOYO_LEVEL} 级，否则无法发送验证码。`}
              >
                角色 UID 和{game.level}
              </Tooltip>
              。
            </p>
            <div className="game-fields">
              <label>
                <span className="field-help">角色 UID</span>
                <input
                  value={uid}
                  onChange={(event) => {
                    resetLogin(true);
                    setUid(event.target.value);
                  }}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="请输入角色 UID"
                  disabled={locked}
                />
              </label>
              <label>
                <span className="field-help">{game.level}</span>
                <input
                  value={level}
                  onChange={(event) => {
                    resetLogin(true);
                    setLevel(event.target.value);
                  }}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder={`请输入${game.level}`}
                  disabled={locked}
                />
              </label>
            </div>
            {levelTooLow && (
              <p className="error-text" role="alert">
                角色等级需大于 {MIN_MIHOYO_LEVEL} 级才能完成验证。
              </p>
            )}
          </Steps.Item>
          <Steps.Item title={codeSent ? "输入验证码" : ""}>
            {status === "submitted" ? (
              <p className="field-help" role="status">
                已提交，请在机器人私聊中查看入群结果。
              </p>
            ) : (
              <LoginCodeFields
                sendLabel={sendLabel}
                canSend={!locked && cooldown === 0 && fieldsValid}
                verified={verified}
                canVerify={!locked && codeValid}
                checking={status === "checking"}
                onResend={() => void handleRequestCode()}
                help={helpButton}
              >
                {codeSent && (
                  <OtpInput
                    value={code}
                    onChange={(value) => {
                      setCode(value);
                      setError("");
                    }}
                    disabled={busy}
                    autoFocus
                  />
                )}
              </LoginCodeFields>
            )}
            {feedback}
          </Steps.Item>
        </VerifierLayout>
      </form>
      {preview}
    </>
  );
}
