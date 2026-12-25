import type { ReactNode } from "react";

interface LoginCodeFieldsProps {
  children: ReactNode;
  help: ReactNode;
  sendLabel: string;
  canSend: boolean;
  canVerify: boolean;
  checking: boolean;
  onResend: () => void;
}

export default function LoginCodeFields({
  children,
  help,
  sendLabel,
  canSend,
  canVerify,
  checking,
  onResend,
}: LoginCodeFieldsProps) {
  if (!children) {
    return (
      <>
        <p className="field-help">确认角色信息后，向游戏内邮箱发送登录验证码。</p>
        <button type="submit" className="primary-button" disabled={!canSend}>
          {sendLabel}
        </button>
      </>
    );
  }

  return (
    <>
      <p className="field-help" role="status">
        请输入游戏内邮箱收到的 6 位登录验证码。
      </p>
      {children}
      <div className="otp-actions">
        {help}
        <button type="button" disabled={!canSend} onClick={onResend}>
          {sendLabel}
        </button>
      </div>
      <button type="submit" className="primary-button" disabled={!canVerify}>
        {checking ? "正在验证…" : "提交验证"}
      </button>
    </>
  );
}
