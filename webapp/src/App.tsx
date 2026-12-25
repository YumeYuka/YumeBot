import { useState } from "react";
import SshSignatureVerifier from "./components/verifiers/SshSignatureVerifier";

export default function App({
  state,
  href,
  submitted,
}: {
  state?: string;
  href?: string;
  submitted: boolean;
}) {
  const [method, setMethod] = useState<"mihoyo" | "ssh">("mihoyo");
  const [sent, setSent] = useState(submitted);
  return (
    <main>
      <section>
        <header>
          <span>OOM. WG.</span>
          <span>YumeBot</span>
        </header>
        <article>
          <h1>{sent ? "已提交验证" : "入群验证"}</h1>
          {sent ? (
            <p role="status">请返回 Telegram 查看机器人发来的入群结果。</p>
          ) : (
            <>
              <p>请在申请后的 5 分钟内任选一种方式完成验证。</p>
              <div role="group" aria-label="验证方式" className="methods">
                <button
                  type="button"
                  aria-pressed={method === "mihoyo"}
                  onClick={() => setMethod("mihoyo")}
                >
                  米哈游登录
                </button>
                <button
                  type="button"
                  aria-pressed={method === "ssh"}
                  onClick={() => setMethod("ssh")}
                >
                  GitHub SSH
                </button>
              </div>
              {!state && (
                <p className="notice" role="alert">
                  请在机器人私聊中发送 /start，从最新的验证按钮进入。
                </p>
              )}
              <div hidden={method !== "mihoyo"} className="panel">
                <p>在登录页完成验证码校验后将自动提交结果。仅用于本次入群，不绑定角色。</p>
                {href ? (
                  <a className="primary" href={href} referrerPolicy="no-referrer">
                    前往米哈游登录 <span aria-hidden="true">→</span>
                  </a>
                ) : (
                  state && (
                    <p className="notice" role="alert">
                      米哈游登录暂不可用，请切换至 GitHub SSH 验签。
                    </p>
                  )
                )}
                <small>请勿在聊天中发送验证码或 Cookie。</small>
              </div>
              <div hidden={method !== "ssh"}>
                <SshSignatureVerifier state={state} onSubmit={() => setSent(true)} />
              </div>
            </>
          )}
        </article>
      </section>
    </main>
  );
}
