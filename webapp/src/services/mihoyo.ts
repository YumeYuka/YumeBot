import "regenerator-runtime/runtime";
import { bundledRegions, type Region, type loginOptions } from "../domain/login";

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

export async function loadRegions(options: ReturnType<typeof loginOptions>, signal: AbortSignal) {
  const { gameBiz, isSea } = options;
  if (import.meta.env.DEV) {
    try {
      const response = await fetch("/api/regions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ sea: isSea ? "os" : "cn", game_biz: gameBiz }),
        credentials: "omit",
        signal: AbortSignal.any([signal, AbortSignal.timeout(5000)]),
      });
      if (response.ok) {
        const { list } = (await response.json()) as { list?: unknown[] };
        if (Array.isArray(list) && list.length && list.every(validRegion)) {
          return { list, local: true };
        }
      }
    } catch {
      // The optional local documentation tool may be offline.
    }
  }
  return { list: bundledRegions(gameBiz), local: false };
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
