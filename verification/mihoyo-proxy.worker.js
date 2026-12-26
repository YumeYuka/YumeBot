const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const APP_ID = "ap0u1hssh534";
const MAX_BODY_BYTES = 4096;
const DEFAULT_ALLOWED_ORIGINS = "https://verify.yumeyuka.moe";

const HOSTS = {
  cn: {
    origin: "https://act.mihoyo.com",
    badge: "https://api-takumi.mihoyo.com/common/badge/v1",
    aigis: "https://api-takumi.mihoyo.com/common/aigis/api/preCheck",
  },
  os: {
    origin: "https://act.hoyoverse.com",
    badge: "https://sg-act-public-api.hoyoverse.com/common/badge/v1",
    aigis: "https://sg-public-api.hoyoverse.com/account/ma-aigis/api/preCheck",
  },
};

const GAME_BIZ = {
  cn: new Set(["hk4e_cn", "hkrpg_cn", "nap_cn", "bh3_cn"]),
  os: new Set(["hk4e_global", "hkrpg_global", "nap_global", "bh3_global"]),
};

const SESSION_ID = /^[a-f0-9]{32}(?:_SG)?$/i;
const DIGITS = /^\d+$/;
const REGION = /^[a-z0-9_]+$/i;
const VALIDATE_KEYS = ["geetest_challenge", "geetest_validate", "geetest_seccode"];

function allowedOrigin(origin, env) {
  if (!origin) return false;
  const allowed = (env.ALLOWED_ORIGINS ?? DEFAULT_ALLOWED_ORIGINS)
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
  if (allowed.includes(origin)) return true;
  return /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
}

function matched(value, maxLength, pattern) {
  return typeof value === "string" &&
    value.length > 0 &&
    value.length <= maxLength &&
    pattern.test(value)
    ? value
    : null;
}

function baseHeaders(host) {
  return {
    "User-Agent": UA,
    Origin: host.origin,
    Referer: `${host.origin}/`,
  };
}

function parseLoginFields(body, { withCode = false } = {}) {
  const sea = body.sea === "os" ? "os" : body.sea === "cn" ? "cn" : null;
  if (!sea) return null;
  const gameBiz =
    typeof body.game_biz === "string" && GAME_BIZ[sea].has(body.game_biz) ? body.game_biz : null;
  const region = matched(body.region, 32, REGION);
  const uid = matched(body.uid, 20, DIGITS);
  const level = matched(body.level, 3, DIGITS);
  if (!gameBiz || !region || !uid || !level) return null;
  const fields = {
    sea,
    host: HOSTS[sea],
    game_biz: gameBiz,
    region,
    uid,
    level,
    lang: sea === "os" ? "en-us" : "zh-cn",
  };
  if (withCode) {
    const code = matched(body.code, 8, DIGITS);
    if (!code) return null;
    fields.code = code;
  }
  return fields;
}

function parseValidate(value) {
  if (value === undefined || value === null) return null;
  if (typeof value !== "object" || Array.isArray(value)) return undefined;
  const validate = {};
  for (const key of VALIDATE_KEYS) {
    const field = value[key];
    if (typeof field !== "string" || !field || field.length > 1024) return undefined;
    validate[key] = field;
  }
  return validate;
}

function toBase64(text) {
  const bytes = new TextEncoder().encode(text);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

async function upstream(url, options) {
  const response = await fetch(url, {
    ...options,
    redirect: "manual",
    signal: AbortSignal.timeout(10_000),
  });
  if (response.status >= 300 && response.status < 400) {
    throw new Error(`unexpected upstream redirect: ${response.status}`);
  }
  return { response, json: await response.json().catch(() => null) };
}

async function regions(c) {
  const query = `game_biz=${encodeURIComponent(c.game_biz)}&lang=${encodeURIComponent(c.lang)}`;
  const { json } = await upstream(`${c.host.badge}/region/list?${query}`, {
    headers: baseHeaders(c.host),
  });
  const list = Array.isArray(json?.data?.list)
    ? json.data.list
        .map((item) => ({
          region: matched(item?.region, 32, REGION),
          region_name: matched(item?.region_name, 64, /^.+$/),
        }))
        .filter((item) => item.region && item.region_name)
    : [];
  return { list };
}

async function precheck(c) {
  const { json } = await upstream(c.host.aigis, {
    method: "POST",
    headers: {
      ...baseHeaders(c.host),
      "Content-Type": "application/json;",
      "x-rpc-app_id": APP_ID,
      "x-rpc-game_biz": "",
      "x-rpc-client_type": "4",
    },
    body: JSON.stringify({
      action_type: "game_captcha",
      api_name: "badge/Badge/SendCaptcha",
      game_biz: c.game_biz,
      region: c.region,
      uid: c.uid,
    }),
  });
  let geetest = null;
  if (json?.data?.mmt_type === 1 && typeof json.data.data === "string") {
    try {
      const parsed = JSON.parse(json.data.data);
      geetest = {
        success: parsed.success,
        gt: typeof parsed.gt === "string" ? parsed.gt : undefined,
        challenge: typeof parsed.challenge === "string" ? parsed.challenge : undefined,
        new_captcha: parsed.new_captcha,
      };
    } catch {
      // Missing or malformed captcha parameters are reported to the client.
    }
  }
  return {
    precheck: json,
    session_id: json?.data?.session_id,
    mmt_type: json?.data?.mmt_type,
    geetest,
    sea: c.sea,
  };
}

async function send(c, sessionId, validate) {
  const aigis = validate ? `${sessionId};${toBase64(JSON.stringify(validate))}` : `${sessionId};`;
  const { response, json } = await upstream(`${c.host.badge}/login/sendCode`, {
    method: "POST",
    headers: {
      ...baseHeaders(c.host),
      "Content-Type": "application/json;",
      "x-rpc-aigis": aigis,
      "x-rpc-app_id": APP_ID,
    },
    body: JSON.stringify({
      game_biz: c.game_biz,
      lang: c.lang,
      level: c.level,
      region: c.region,
      uid: c.uid,
    }),
  });
  return { status: response.status, json };
}

async function check(c) {
  const { response, json } = await upstream(`${c.host.badge}/login/checkCode`, {
    method: "POST",
    headers: { ...baseHeaders(c.host), "Content-Type": "application/json;" },
    body: JSON.stringify({
      game_biz: c.game_biz,
      lang: c.lang,
      level: c.level,
      region: c.region,
      uid: c.uid,
      code: c.code,
    }),
  });
  const data = json?.data && typeof json.data === "object" ? json.data : null;
  const retcode = typeof json?.retcode === "number" ? json.retcode : -1;
  return {
    verified: response.ok && retcode === 0,
    retcode,
    message: typeof json?.message === "string" ? json.message : "",
    data: data
      ? {
          game: String(data.game ?? ""),
          region: String(data.region ?? ""),
          game_uid: String(data.game_uid ?? ""),
          game_biz: String(data.game_biz ?? ""),
          level: Number(data.level ?? 0),
          nickname: String(data.nickname ?? ""),
          region_name: String(data.region_name ?? ""),
        }
      : null,
  };
}

async function readJson(request) {
  const text = await request.text();
  if (new TextEncoder().encode(text).length > MAX_BODY_BYTES) {
    throw new RangeError("payload too large");
  }
  return text ? JSON.parse(text) : {};
}

export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (!pathname.startsWith("/api/") && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    const origin = request.headers.get("origin");
    const originAllowed = origin ? allowedOrigin(origin, env) : true;
    const cors =
      origin && originAllowed
        ? {
            "Access-Control-Allow-Origin": origin,
            "Access-Control-Allow-Methods": "POST, OPTIONS",
            "Access-Control-Allow-Headers": "Content-Type",
            "Access-Control-Max-Age": "600",
            Vary: "Origin",
          }
        : {};
    const json = (status, body) =>
      Response.json(body, {
        status,
        headers: { "Cache-Control": "no-store", ...cors },
      });

    if (!originAllowed) return json(403, { error: "forbidden" });
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
    if (request.method !== "POST") return json(405, { error: "method not allowed" });

    try {
      const body = await readJson(request);
      if (pathname === "/api/regions") {
        const sea = body.sea === "os" ? "os" : body.sea === "cn" ? "cn" : null;
        const gameBiz =
          typeof body.game_biz === "string" && GAME_BIZ[sea]?.has(body.game_biz)
            ? body.game_biz
            : null;
        if (!sea || !gameBiz) return json(400, { error: "参数错误" });
        const host = HOSTS[sea];
        return json(
          200,
          await regions({ sea, host, game_biz: gameBiz, lang: sea === "os" ? "en-us" : "zh-cn" }),
        );
      }

      if (pathname === "/api/precheck") {
        const fields = parseLoginFields(body);
        if (!fields) return json(400, { error: "参数错误" });
        return json(200, await precheck(fields));
      }

      if (pathname === "/api/send") {
        const fields = parseLoginFields(body);
        const sessionId = matched(body.session_id, 40, SESSION_ID);
        const validate = parseValidate(body.validate);
        if (!fields || !sessionId || validate === undefined) {
          return json(400, { error: "参数错误" });
        }
        return json(200, await send(fields, sessionId, validate));
      }

      if (pathname === "/api/check") {
        const fields = parseLoginFields(body, { withCode: true });
        if (!fields) return json(400, { error: "参数错误" });
        return json(200, await check(fields));
      }

      return json(404, { error: "not found" });
    } catch (error) {
      if (error instanceof SyntaxError) return json(400, { error: "invalid json" });
      if (error instanceof RangeError) return json(413, { error: "payload too large" });
      console.error("mihoyo proxy error", error?.stack || error);
      return json(502, { error: "验证服务暂不可用，请稍后重试。" });
    }
  },
};
