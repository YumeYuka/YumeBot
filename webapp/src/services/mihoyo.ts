import {
  bundledRegions,
  type MihoyoLoginFields,
  type Region,
  type RegionQuery,
} from "../domain/login";

const API_BASE = (import.meta.env.VITE_MIHOYO_API_BASE ?? "/api").replace(/\/+$/, "");
const REQUEST_TIMEOUT_MILLIS = 15_000;

function validRegion(item: unknown): item is Region {
  return (
    !!item &&
    typeof item === "object" &&
    "region" in item &&
    "region_name" in item &&
    typeof item.region === "string" &&
    !!item.region &&
    typeof item.region_name === "string" &&
    !!item.region_name
  );
}

export class MihoyoError extends Error {
  retcode: number | undefined;

  constructor(message: string, retcode?: number) {
    super(message);
    this.name = "MihoyoError";
    this.retcode = retcode;
  }
}

async function postJson<T>(path: string, body: unknown, signal: AbortSignal): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      credentials: "omit",
      signal: AbortSignal.any([signal, AbortSignal.timeout(REQUEST_TIMEOUT_MILLIS)]),
    });
  } catch (error) {
    if (signal.aborted) throw error;
    throw new MihoyoError("连接验证服务失败，请检查网络后重试。");
  }
  if (!response.ok) {
    throw new MihoyoError("验证服务暂不可用，请稍后重试。");
  }
  try {
    return (await response.json()) as T;
  } catch {
    throw new MihoyoError("验证服务返回了无效数据，请稍后重试。");
  }
}

export async function loadRegions(options: RegionQuery, signal: AbortSignal): Promise<Region[]> {
  const { game_biz: gameBiz } = options;
  const fallback = bundledRegions(gameBiz);
  if (import.meta.env.DEV || import.meta.env.VITE_MIHOYO_API_BASE) {
    try {
      const response = await fetch(`${API_BASE}/regions`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(options),
        credentials: "omit",
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      });
      if (response.ok) {
        const { list } = (await response.json()) as { list?: unknown[] };
        if (Array.isArray(list) && list.length && list.every(validRegion)) {
          const order = new Map(fallback.map((item, index) => [item.region, index]));
          return list.sort(
            (a, b) =>
              (order.get(a.region) ?? fallback.length) - (order.get(b.region) ?? fallback.length),
          );
        }
      }
    } catch {
      // The optional proxy may be offline; bundled regions still work.
    }
  }
  return fallback;
}

export type GeetestParams = {
  success?: number | boolean;
  gt?: string;
  challenge?: string;
  new_captcha?: number | boolean;
};

export type GeetestValidate = {
  geetest_challenge: string;
  geetest_validate: string;
  geetest_seccode: string;
};

export type MihoyoIdentity = {
  game: string;
  region: string;
  game_uid: string;
  game_biz: string;
  level: number;
  nickname: string;
  region_name: string;
};

export type PrecheckResult = {
  sessionId: string;
  mmtType: number;
  geetest: GeetestParams | null;
};

type PrecheckResponse = {
  session_id?: string;
  mmt_type?: number;
  geetest?: GeetestParams | null;
  precheck?: { retcode?: number; message?: string };
};

export async function preCheck(
  fields: MihoyoLoginFields,
  signal: AbortSignal,
): Promise<PrecheckResult> {
  const response = await postJson<PrecheckResponse>("/precheck", fields, signal);
  const retcode = response.precheck?.retcode ?? 0;
  if (retcode !== 0) {
    throw new MihoyoError(
      response.precheck?.message || "获取角色信息失败，请检查 UID 和等级后重试。",
      retcode,
    );
  }
  if (typeof response.session_id !== "string" || !response.session_id) {
    throw new MihoyoError("验证服务返回了无效的会话，请稍后重试。");
  }
  const mmtType = typeof response.mmt_type === "number" ? response.mmt_type : 1;
  const geetest = response.geetest ?? null;
  if (mmtType === 1 && (!geetest?.gt || !geetest.challenge)) {
    throw new MihoyoError("未获取到人机验证参数，请稍后重试。");
  }
  return { sessionId: response.session_id, mmtType, geetest };
}

type SendResponse = {
  json?: { retcode?: number; message?: string } | null;
  retcode?: number;
  message?: string;
  error?: string;
};

export async function sendCode(
  fields: MihoyoLoginFields,
  sessionId: string,
  validate: GeetestValidate | null,
  signal: AbortSignal,
): Promise<void> {
  const response = await postJson<SendResponse>(
    "/send",
    { ...fields, session_id: sessionId, validate },
    signal,
  );
  const payload = response.json ?? response;
  const retcode = payload.retcode ?? -1;
  if (retcode !== 0) {
    throw new MihoyoError(
      payload.message || response.error || "验证码发送失败，请稍后重试。",
      retcode,
    );
  }
}

type CheckResponse = {
  verified?: boolean;
  retcode?: number;
  message?: string;
  data?: MihoyoIdentity | null;
  json?: { retcode?: number; message?: string; data?: MihoyoIdentity | null } | null;
  error?: string;
};

export async function checkCode(
  fields: MihoyoLoginFields,
  code: string,
  signal: AbortSignal,
): Promise<MihoyoIdentity | null> {
  const response = await postJson<CheckResponse>("/check", { ...fields, code }, signal);
  const payload = response.json ?? response;
  const retcode = payload.retcode ?? (response.verified === true ? 0 : -1);
  if (response.verified !== true && retcode !== 0) {
    throw new MihoyoError(
      payload.message || response.error || "验证码错误，请检查后重试。",
      retcode,
    );
  }
  return payload.data ?? null;
}
