import type { GeetestParams, GeetestValidate } from "./mihoyo";

export type GeetestConfig = {
  gt: string;
  challenge: string;
  offline: boolean;
  new_captcha: number | boolean;
  product: "bind";
  lang: string;
  api_server: string;
};

type GeetestInstance = {
  appendTo: (target: string | HTMLElement) => void;
  onReady: (callback: () => void) => void;
  onSuccess: (callback: () => void) => void;
  onError: (callback: (error: unknown) => void) => void;
  onClose: (callback: () => void) => void;
  verify: () => void;
  getValidate: () => GeetestValidate | false;
};

declare global {
  interface Window {
    initGeetest?: (config: GeetestConfig, callback: (captcha: GeetestInstance) => void) => void;
  }
}

const GEETEST_SCRIPT = "https://static.geetest.com/static/tools/gt.js";
let loading: Promise<void> | undefined;

function loadGeetest(): Promise<void> {
  if (window.initGeetest) return Promise.resolve();
  if (loading) return loading;
  const promise = new Promise<void>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GEETEST_SCRIPT;
    script.async = true;
    script.onload = () => {
      if (window.initGeetest) resolve();
      else reject(new Error("人机验证组件不可用，请重试。"));
    };
    script.onerror = () => {
      script.remove();
      loading = undefined;
      reject(new Error("人机验证组件加载失败，请检查网络后重试。"));
    };
    document.head.appendChild(script);
  });
  loading = promise;
  return promise;
}

export function geetestConfig(geetest: GeetestParams, sea: "cn" | "os"): GeetestConfig | null {
  if (!geetest.gt || !geetest.challenge) return null;
  return {
    gt: geetest.gt,
    challenge: geetest.challenge,
    offline: !geetest.success,
    new_captcha: geetest.new_captcha ?? 1,
    product: "bind",
    lang: sea === "os" ? "en" : "zh-cn",
    api_server: sea === "os" ? "api-na.geetest.com" : "api.geetest.com",
  };
}

export async function verifyGeetest(
  container: HTMLElement,
  config: GeetestConfig,
  signal: AbortSignal,
): Promise<GeetestValidate> {
  await loadGeetest();
  if (signal.aborted) throw new DOMException("已取消", "AbortError");
  if (!window.initGeetest) throw new Error("人机验证组件不可用，请重试。");
  const initGeetest = window.initGeetest;
  container.replaceChildren();

  return new Promise<GeetestValidate>((resolve, reject) => {
    let settled = false;
    const cleanup = () => {
      signal.removeEventListener("abort", onAbort);
      container.replaceChildren();
    };
    const finish = (callback: () => void) => {
      if (settled) return;
      settled = true;
      cleanup();
      callback();
    };
    const onAbort = () => finish(() => reject(new DOMException("已取消", "AbortError")));
    signal.addEventListener("abort", onAbort, { once: true });

    initGeetest(config, (captcha) => {
      if (settled) return;
      captcha.appendTo(container);
      captcha.onReady(() => captcha.verify());
      captcha.onSuccess(() => {
        const validate = captcha.getValidate();
        if (validate) finish(() => resolve(validate));
        else finish(() => reject(new Error("人机验证失败，请重试。")));
      });
      captcha.onError(() => finish(() => reject(new Error("人机验证出错，请重试。"))));
      captcha.onClose(() => finish(() => reject(new Error("已关闭人机验证，请重新获取验证码。"))));
    });
  });
}
