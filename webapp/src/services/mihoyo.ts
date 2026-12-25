import "regenerator-runtime/runtime";
import type { loginOptions } from "../domain/login";

type EventLogin = {
  show: () => Promise<unknown>;
  hideUid: () => void;
};

type Vue = {
  extend: (options: object) => Vue;
  prototype: { $eventLogin: EventLogin };
};

declare global {
  interface Window {
    Vue?: Vue;
    miHoYoEventLogin?: { install: (vue: Vue, options: ReturnType<typeof loginOptions>) => void };
  }
}

function script(src: string) {
  return new Promise<void>((resolve, reject) => {
    const element = document.createElement("script");
    element.src = src;
    element.referrerPolicy = "no-referrer";
    element.onload = () => resolve();
    element.onerror = () => {
      element.remove();
      reject(new Error("登录组件加载失败，请检查网络后重试。"));
    };
    document.head.appendChild(element);
  });
}

// The widget otherwise leaves its server picker empty when the browser blocks the region list.
export async function regionsAvailable(
  options: ReturnType<typeof loginOptions>,
  signal: AbortSignal,
) {
  const origin = options.isSea
    ? "https://sg-act-public-api.hoyoverse.com"
    : "https://api-takumi.mihoyo.com";
  const url = new URL("/common/badge/v1/region/list", origin);
  url.searchParams.set("game_biz", options.gameBiz);
  url.searchParams.set("lang", options.lang);
  try {
    const response = await fetch(url, {
      credentials: "omit",
      referrerPolicy: "no-referrer",
      signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    });
    if (!response.ok) return false;
    const body = (await response.json()) as { retcode?: number; data?: { list?: unknown[] } };
    return body.retcode === 0 && Array.isArray(body.data?.list) && body.data.list.length > 0;
  } catch {
    return false;
  }
}

export async function prepareLogin(options: ReturnType<typeof loginOptions>) {
  const base = "https://webstatic.mihoyo.com/dora/";
  if (!window.Vue) await script(base + "lib/vue/2.6.11/vue.min.js");
  if (!window.miHoYoEventLogin) await script(base + "biz/mihoyo-event-login/v2/main.js");
  if (!window.Vue || !window.miHoYoEventLogin) throw new Error("登录组件暂不可用。");

  // Each game needs its own Vue plugin instance and locale.
  const vue = window.Vue.extend({});
  window.miHoYoEventLogin.install(vue, options);
  return vue.prototype.$eventLogin;
}
