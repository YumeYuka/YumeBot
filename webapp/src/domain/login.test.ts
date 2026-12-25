import { expect, test } from "vite-plus/test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import App from "../App";
import { loginRequest, requestState } from "./login";

const state = "f".repeat(32);
const url = new URL("https://example.org/YumeBot/?state=" + state);
const login = "https://login.example.org/verify";

test("default login and independent SSH option", () => {
  const html = renderToStaticMarkup(createElement(App, { state, submitted: false, href: login }));
  expect(html).toContain('aria-pressed="true">米哈游登录');
  expect(html).toContain('aria-pressed="false">GitHub SSH');
  expect(html).toContain("YumeBot:" + state);
  expect(html).toContain("-n yumebot");
});

test("login sends only the current state to the configured HTTPS origin", () => {
  expect(loginRequest(url, login)).toEqual({ href: login + "?state=" + state });
  expect(loginRequest(url, "http://example.org")).toBeNull();
  const disabled = new URL(url.href + "&login=off");
  expect(loginRequest(disabled, login)).toBeNull();
  expect(requestState(disabled)).toBe(state);
  expect(requestState(new URL("https://example.org/?state=bad"))).toBeUndefined();
});

test("only an opaque ticket may return through Telegram", () => {
  const ticket = "1".repeat(32);
  expect(loginRequest(new URL(url.href + "#ticket=" + ticket))).toEqual({
    payload: { event: "uid_login_ticket", state, ticket },
  });
  expect(loginRequest(new URL(url.href + "#ticket=123456"))).toBeNull();
  expect(loginRequest(new URL(url.href + "&verified=true"))).toBeNull();
});
