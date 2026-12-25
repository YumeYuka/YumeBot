import "regenerator-runtime/runtime";
import { bundledRegions, type Region, type loginOptions } from "../domain/login";

type EventLogin = {
  show: () => Promise<unknown>;
  hideUid: () => void;
};

type Vue = {
  extend: (options: object) => Vue;
  prototype: { $eventLogin: EventLogin; $toast?: (notice: string) => void };
};

declare global {
  interface Window {
    Vue?: Vue;
    miHoYoEventLogin?: {
      install: (vue: Vue, options: ReturnType<typeof loginOptions>) => Promise<void>;
    };
  }
}

const scripts = new Map<string, Promise<void>>();
const loginScript = "https://webstatic.mihoyo.com/dora/biz/mihoyo-event-login/v2/main.js";

function script(src: string) {
  const pending = scripts.get(src);
  if (pending) return pending;
  const loading = new Promise<void>((resolve, reject) => {
    const element = document.createElement("script");
    element.crossOrigin = "anonymous";
    element.src = src;
    element.referrerPolicy = "no-referrer";
    element.onload = () => resolve();
    element.onerror = () => {
      scripts.delete(src);
      element.remove();
      reject(new Error("登录组件加载失败，请检查网络后重试。"));
    };
    document.head.appendChild(element);
  });
  scripts.set(src, loading);
  return loading;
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
  const fallback = bundledRegions(gameBiz);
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
          const order = new Map(fallback.map((item, index) => [item.region, index]));
          return list.sort(
            (a, b) =>
              (order.get(a.region) ?? fallback.length) - (order.get(b.region) ?? fallback.length),
          );
        }
      }
    } catch {
      // The optional local documentation tool may be offline.
    }
  }
  return fallback;
}

type WidgetView = {
  $children: WidgetView[];
  isCaptcha?: boolean;
  $watch: (name: "isSend", changed: (sent: boolean) => void) => () => void;
};

type LoginView = WidgetView & {
  $el: HTMLElement;
  getRegions?: () => void;
  regions: Region[];
  region: string;
};

function findSendControl(view: WidgetView): WidgetView | undefined {
  if (view.isCaptcha) return view;
  for (const child of view.$children) {
    const control = findSendControl(child);
    if (control) return control;
  }
}

function bindLoginFeedback(
  view: LoginView,
  signal: AbortSignal,
  onNotice: (notice: string) => void,
) {
  const root = view.$el;
  const send = root.querySelector<HTMLElement>(".mhy-event-login-input__btn");
  const submit = root.querySelector<HTMLElement>(".mhy-event-login-uid__submit");
  const codeField = send?.parentElement?.querySelector("input");
  const control = findSendControl(view);
  let pending: HTMLElement | undefined;
  let timer: number | undefined;
  let nextSend = 0;

  // v2 updates isSend only after its send request succeeds. A countdown ending
  // permits a resend without invalidating a code that was already delivered.
  if (control && send && submit && codeField) {
    codeField.disabled = true;
    codeField.required = true;
    codeField.pattern = "[0-9]{6}";
    codeField.maxLength = 6;
    submit.setAttribute("aria-disabled", "true");
    const unwatch = control.$watch("isSend", (sent) => {
      send.setAttribute("aria-disabled", String(sent));
      if (!sent || signal.aborted) return;
      codeField.disabled = false;
      submit.removeAttribute("aria-disabled");
      finish("验证码已发送，请输入收到的 6 位数字。");
      codeField.focus();
    });
    signal.addEventListener("abort", unwatch, { once: true });
  }

  function finish(message: string) {
    clearTimeout(timer);
    pending?.removeAttribute("aria-busy");
    pending = undefined;
    if (!signal.aborted) onNotice(message);
  }

  for (const action of [send, submit]) {
    if (!action) continue;
    action.addEventListener(
      "click",
      (event) => {
        // v2 ignores sends within 500 ms, even after a synchronous field error.
        if (
          pending ||
          (action === send && performance.now() < nextSend) ||
          action.getAttribute("aria-disabled") === "true"
        ) {
          event.preventDefault();
          event.stopImmediatePropagation();
          return;
        }
        if (action === submit && codeField && !codeField.validity.valid) {
          event.preventDefault();
          event.stopImmediatePropagation();
          codeField.focus();
          finish("请输入 6 位数字验证码。");
          return;
        }
        if (action === send) nextSend = performance.now() + 500;
        pending = action;
        action.setAttribute("aria-busy", "true");
        onNotice(action === send ? "正在请求验证码，请按提示完成人机验证。" : "正在验证…");
        timer = window.setTimeout(() => finish("验证请求超时，请重试。"), 60000);
      },
      { capture: true, signal },
    );
  }

  // The v2 widget reports field errors through $toast, but a failed preCheck
  // rejects a separate promise. Only handle errors from this SDK while active.
  window.addEventListener(
    "unhandledrejection",
    (event) => {
      const reason: unknown = event.reason;
      if (!pending || !(reason instanceof Error) || !reason.stack?.includes(loginScript)) return;
      event.preventDefault();
      finish(
        pending === send
          ? "无法连接米哈游验证服务，验证码请求失败。"
          : "验证未完成，请检查网络后重试。",
      );
    },
    { signal },
  );

  signal.addEventListener("abort", () => clearTimeout(timer), { once: true });
  return finish;
}

function styleLoginForm(
  root: HTMLElement,
  options: ReturnType<typeof loginOptions>,
  signal: AbortSignal,
) {
  // The channel guidance is next to the radio group. v2 also shows the
  // Genshin text for Honkai Impact 3rd, which has different servers and levels.
  const tip = root.querySelector<HTMLElement>(".mhy-event-login-uid__tip");
  if (tip && /天空岛|星穹列车/.test(tip.textContent ?? "")) tip.hidden = true;

  const fields = root.querySelectorAll<HTMLInputElement>(
    ".mhy-event-login-uid__form > .mhy-event-login-input > input",
  );
  if (options.gameBiz.startsWith("bh3_") && fields[1]) {
    fields[1].placeholder = options.isSea ? "Captain Level" : "请输入舰长等级";
  }
  for (const field of fields) {
    field.inputMode = "numeric";
    field.setAttribute("aria-label", field.placeholder);
  }

  // The two SDK actions are divs and otherwise unreachable by keyboard.
  for (const action of root.querySelectorAll<HTMLElement>(
    ".mhy-event-login-input__btn, .mhy-event-login-uid__submit",
  )) {
    action.setAttribute("role", "button");
    action.tabIndex = 0;
    action.addEventListener(
      "keydown",
      (event) => {
        if (event.key !== "Enter" && event.key !== " ") return;
        event.preventDefault();
        if (!event.repeat) action.click();
      },
      { signal },
    );
  }
}

export async function mountLogin(
  host: HTMLElement,
  options: ReturnType<typeof loginOptions>,
  server: Region,
  signal: AbortSignal,
  onReady: () => void,
  onNotice: (notice: string) => void,
) {
  if (!window.Vue) await script("https://webstatic.mihoyo.com/dora/lib/vue/2.6.11/vue.min.js");
  if (!window.miHoYoEventLogin) await script(loginScript);
  if (!window.Vue || !window.miHoYoEventLogin) throw new Error("登录组件暂不可用。");

  if (signal.aborted) return;

  let report = onNotice;
  // Scope the v2 widget to this game. Only the public server choice is shared
  // with React. The provider owns the UID, level, SMS code and login request.
  const vue = window.Vue.extend({
    created(this: LoginView) {
      if (!this.getRegions) return;
      this.getRegions = () => {
        this.regions = [server];
        this.region = server.region;
      };
    },
    mounted(this: LoginView) {
      if (!this.getRegions) return;
      // v2 appends its root to body synchronously after $mount. Move it into
      // the page before the browser paints, including on a fast game switch.
      queueMicrotask(() => {
        if (signal.aborted) {
          vue.prototype.$eventLogin.hideUid();
          return;
        }
        styleLoginForm(this.$el, options, signal);
        report = bindLoginFeedback(this, signal, onNotice);
        host.replaceChildren(this.$el);
        onReady();
      });
    },
  });
  await window.miHoYoEventLogin.install(vue, options);
  if (signal.aborted) return;
  const sdk = vue.prototype.$eventLogin;
  // Nested controls use the base Vue prototype for validation messages.
  const baseVue = window.Vue.prototype;
  const notify = (notice: string) => {
    if (signal.aborted) return;
    report(typeof notice === "string" && notice ? notice : "验证未完成，请重试。");
  };
  baseVue.$toast ??= notify;
  const close = () => {
    if (baseVue.$toast === notify) delete baseVue.$toast;
    sdk.hideUid();
  };
  signal.addEventListener("abort", close, { once: true });
  try {
    await sdk.show();
  } finally {
    signal.removeEventListener("abort", close);
    close();
  }
}
