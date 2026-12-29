import type { ReactNode } from "react";
import VerificationButton from "./VerificationButton";

interface LoginCodeFieldsProps {
  children: ReactNode;
  help: ReactNode;
  sendLabel: string;
  canSend: boolean;
  canVerify: boolean;
  verified: boolean;
  checking: boolean;
  onResend: () => void;
}

export default function LoginCodeFields({
  children,
  help,
  sendLabel,
  canSend,
  canVerify,
  verified,
  checking,
  onResend,
}: LoginCodeFieldsProps) {
  if (!children && !verified) {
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
      {verified ? (
        <>
          <h3 className="otp-success-title">角色验证成功</h3>
          <p className="field-help">如需入群，请从机器人私聊的聊天键盘打开验证页面。</p>
        </>
      ) : (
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
        </>
      )}
      <VerificationButton verified={verified} checking={checking} canVerify={canVerify}>
        提交验证
      </VerificationButton>
    </>
  );
}
