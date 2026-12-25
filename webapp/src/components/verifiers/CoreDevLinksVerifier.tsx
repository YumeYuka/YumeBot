import { useEffect, useMemo, useState } from "react";
import { Steps, Tooltip } from "@mintlify/components";
import { useQuizStore } from "../../stores/quiz";
import {
  getTelegramLaunchUser,
  getTelegramStartParam,
  sendTelegramVerification,
} from "../../services/telegramMiniApp";
import type { VerifierProps } from "./types";

const REQUIRED_CORE_DEV_LINK_COUNT = 2;
const REQUIRED_APEX_DOMAIN = "https://oom-wg.dev";

const CORE_DEV_PROFILES = [
  "https://github.com/ShIroRRen",
  "https://github.com/YumeYuka",
  "https://github.com/NuoFang6",
  "https://github.com/Linso05",
  "https://github.com/FengYing1314",
];

function normalizeGithubProfileUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(withProtocol);
    const username = url.pathname.split("/").filter(Boolean)[0];
    if (!username || url.hostname.toLowerCase() !== "github.com") return "";
    return `https://github.com/${username.toLowerCase()}`;
  } catch {
    return "";
  }
}

function normalizeApexDomainUrl(value: string) {
  const trimmed = value.trim();
  if (!trimmed) return "";

  const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;

  try {
    const url = new URL(withProtocol);
    const hasRootPath = url.pathname === "/" || url.pathname === "";
    if (url.hostname.toLowerCase() !== "oom-wg.dev" || !hasRootPath) return "";
    return REQUIRED_APEX_DOMAIN;
  } catch {
    return "";
  }
}

export default function CoreDevLinksVerifier({
  onVerified,
  verified,
  verifierSelector,
}: VerifierProps) {
  const { challenge, generateChallenge } = useQuizStore();
  const [links, setLinks] = useState<string[]>(() => Array(REQUIRED_CORE_DEV_LINK_COUNT).fill(""));
  const [apexDomain, setApexDomain] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "error">("idle");
  const [statusText, setStatusText] = useState("");

  useEffect(() => {
    generateChallenge();
  }, []);

  const acceptedProfiles = useMemo(
    () => new Set(CORE_DEV_PROFILES.map(normalizeGithubProfileUrl)),
    [],
  );
  const normalizedLinks = links.map(normalizeGithubProfileUrl).filter(Boolean);
  const uniqueValidLinks = [...new Set(normalizedLinks)].filter((link) =>
    acceptedProfiles.has(link),
  );
  const normalizedApexDomain = normalizeApexDomainUrl(apexDomain);
  const filledLinkCount = links.filter((link) => link.trim().length > 0).length;
  const hasInvalidLink = filledLinkCount > 0 && normalizedLinks.length !== filledLinkCount;
  const hasDuplicateLink = normalizedLinks.length !== new Set(normalizedLinks).size;
  const hasInvalidApexDomain = apexDomain.trim().length > 0 && !normalizedApexDomain;
  const canVerify =
    filledLinkCount === REQUIRED_CORE_DEV_LINK_COUNT &&
    uniqueValidLinks.length === REQUIRED_CORE_DEV_LINK_COUNT &&
    normalizedApexDomain === REQUIRED_APEX_DOMAIN &&
    !hasDuplicateLink &&
    !hasInvalidLink &&
    !hasInvalidApexDomain &&
    status !== "loading";

  const updateLink = (index: number, value: string) => {
    setLinks((current) => current.map((link, i) => (i === index ? value : link)));
  };

  const verifyLinks = async () => {
    try {
      setStatus("loading");
      setStatusText("验证中");

      if (filledLinkCount !== REQUIRED_CORE_DEV_LINK_COUNT) {
        throw new Error(`请填写 ${REQUIRED_CORE_DEV_LINK_COUNT} 个 GitHub 主页链接`);
      }

      if (hasInvalidLink) {
        throw new Error("请填写有效的 GitHub 主页链接");
      }

      if (hasDuplicateLink) {
        throw new Error("请不要重复填写同一个 Core dev");
      }

      if (uniqueValidLinks.length !== REQUIRED_CORE_DEV_LINK_COUNT) {
        throw new Error("至少有一个链接不在 OOM WG Core dev 列表中");
      }

      if (normalizedApexDomain !== REQUIRED_APEX_DOMAIN) {
        throw new Error("OOM WG apex 域名不正确，请确认后重试");
      }

      const telegramUser = getTelegramLaunchUser();
      sendTelegramVerification({
        schemaVersion: 1,
        event: "core_dev_links_verified",
        challenge,
        coreDevLinks: uniqueValidLinks,
        oomWgApexDomain: normalizedApexDomain,
        verifiedAt: new Date().toISOString(),
        telegramStartParam: getTelegramStartParam(),
        telegramUserId: telegramUser ? String(telegramUser.id) : undefined,
      });

      onVerified();
      setStatus("idle");
      setStatusText("");
    } catch (error) {
      setStatus("error");
      setStatusText(error instanceof Error ? error.message : "Core dev 链接验证失败");
    }
  };

  return (
    <form
      className="verify-form"
      onSubmit={(e) => {
        e.preventDefault();
        void verifyLinks();
      }}
    >
      <div className="verifier-header">
        <h2 className="verifier-title">OOM WG 信息验证</h2>
        <div className="verifier-header-selector">{verifierSelector}</div>
      </div>
      <p className="field-help">
        随意列举 OOM WG 的 {REQUIRED_CORE_DEV_LINK_COUNT} 个 Core dev GitHub 主页链接，并填写 OOM WG
        的
        <Tooltip
          title="apex 域名"
          description="apex 域名是一个站点的根域名，不包含 www、其他子域名、路径或查询参数。"
          cta="了解域名结构"
          href="https://zh.wikipedia.org/wiki/%E5%9F%9F%E5%90%8D"
        >
          apex 域名
        </Tooltip>
        。
      </p>
      <div className="verifier-mobile-selector">{verifierSelector}</div>

      <Steps>
        <Steps.Item title="填写 Core dev GitHub 主页链接">
          <p className="field-help">示例格式：https://github.com/username</p>
          <div className="core-dev-link-list">
            {links.map((link, index) => {
              const normalizedLink = normalizeGithubProfileUrl(link);
              const isInvalid = link.trim().length > 0 && !acceptedProfiles.has(normalizedLink);
              return (
                <input
                  key={index}
                  value={link}
                  onChange={(e) => updateLink(index, e.target.value)}
                  className={isInvalid ? "invalid" : ""}
                  placeholder={`第 ${index + 1} 个 GitHub 主页链接`}
                  type="url"
                />
              );
            })}
          </div>
        </Steps.Item>

        <Steps.Item title="填写 OOM WG apex 域名">
          <p className="field-help">填写 OOM WG 的 apex 域名，不要包含 www、子域名或额外路径。</p>
          <input
            value={apexDomain}
            onChange={(e) => setApexDomain(e.target.value)}
            className={hasInvalidApexDomain ? "invalid" : ""}
            placeholder="https://example.org"
            type="url"
          />
        </Steps.Item>

        <Steps.Item title="">
          <p className="field-help">确认输入无误后执行链接校验。</p>
          <button
            className={`primary-button ${verified ? "success" : ""}`}
            disabled={!canVerify && !verified}
            type="submit"
          >
            {verified ? "验证成功" : status === "loading" ? "验证中..." : "验证链接"}
          </button>
          {status === "error" && <p className="error-text">{statusText}</p>}
        </Steps.Item>
      </Steps>
    </form>
  );
}
