import http from "node:http";

const PORT = Number(process.env.PORT || 8791);
const HOST = process.env.HOST || "127.0.0.1";
const UA =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const APP_ID = "ap0u1hssh534";
const MAX_BODY_BYTES = 4096;
const UPSTREAM_TIMEOUT_MILLIS = 10_000;

const ALLOWED_ORIGINS = new Set(
  (
    process.env.MIHOYO_PROXY_ALLOWED_ORIGINS ??
    "https://verify.yumeyuka.moe,http://localhost:5173,http://127.0.0.1:5173"
  )
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean),
);

function allowedOrigin(origin) {
  if (!origin) return false;
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return /^https?:\/\/(?:localhost|127\.0\.0\.1)(?::\d+)?$/.test(origin);
}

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
  const gameBiz = typeof body.game_biz === "string" && GAME_BIZ[sea].has(body.game_biz) ? body.game_biz : null;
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

// `undefined` means malformed, `null` means omitted (mmt_type = 0).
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

async function readJson(req) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw new RangeError("payload too large");
    chunks.push(chunk);
  }
  const text = Buffer.concat(chunks).toString("utf8");
  return text ? JSON.parse(text) : {};
}

async function upstream(url, options) {
  const response = await fetch(url, {
    ...options,
    redirect: "error",
    signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MILLIS),
  });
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
  const aigis = validate ? `${sessionId};${Buffer.from(JSON.stringify(validate)).toString("base64")}` : `${sessionId};`;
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

const server = http.createServer(async (req, res) => {
  const origin = req.headers.origin;
  const originAllowed = origin ? allowedOrigin(origin) : true;
  const cors = origin && originAllowed
    ? {
        "Access-Control-Allow-Origin": origin,
        "Access-Control-Allow-Methods": "POST, OPTIONS",
        "Access-Control-Allow-Headers": "Content-Type",
        "Access-Control-Max-Age": "600",
        Vary: "Origin",
      }
    : {};
  const sendJson = (status, body) => {
    res.writeHead(status, {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...cors,
    });
    res.end(JSON.stringify(body));
  };

  if (!originAllowed) return sendJson(403, { error: "forbidden" });
  if (req.method === "OPTIONS") {
    res.writeHead(204, cors);
    return res.end();
  }
  if (req.method !== "POST") return sendJson(405, { error: "method not allowed" });

  const { pathname } = new URL(req.url ?? "/", "http://127.0.0.1");
  try {
    const body = await readJson(req);
    if (pathname === "/api/regions") {
      const sea = body.sea === "os" ? "os" : body.sea === "cn" ? "cn" : null;
      const gameBiz = typeof body.game_biz === "string" && GAME_BIZ[sea]?.has(body.game_biz) ? body.game_biz : null;
      if (!sea || !gameBiz) return sendJson(400, { error: "参数错误" });
      const host = HOSTS[sea];
      return sendJson(200, await regions({ sea, host, game_biz: gameBiz, lang: sea === "os" ? "en-us" : "zh-cn" }));
    }

    if (pathname === "/api/precheck") {
      const fields = parseLoginFields(body);
      if (!fields) return sendJson(400, { error: "参数错误" });
      return sendJson(200, await precheck(fields));
    }

    if (pathname === "/api/send") {
      const fields = parseLoginFields(body);
      const sessionId = matched(body.session_id, 40, SESSION_ID);
      const validate = parseValidate(body.validate);
      if (!fields || !sessionId || validate === undefined) return sendJson(400, { error: "参数错误" });
      return sendJson(200, await send(fields, sessionId, validate));
    }

    if (pathname === "/api/check") {
      const fields = parseLoginFields(body, { withCode: true });
      if (!fields) return sendJson(400, { error: "参数错误" });
      return sendJson(200, await check(fields));
    }

    return sendJson(404, { error: "not found" });
  } catch (error) {
    if (error instanceof SyntaxError) return sendJson(400, { error: "invalid json" });
    if (error instanceof RangeError) return sendJson(413, { error: "payload too large" });
    return sendJson(502, { error: "验证服务暂不可用，请稍后重试。" });
  }
});

server.listen(PORT, HOST, () => {
  console.log(`miHoYo login proxy listening on http://${HOST}:${PORT}`);
});
