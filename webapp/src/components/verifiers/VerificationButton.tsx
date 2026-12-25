interface VerificationButtonProps {
  verified: boolean;
  checking: boolean;
  canVerify: boolean;
  children: string;
}

export default function VerificationButton({
  verified,
  checking,
  canVerify,
  children,
}: VerificationButtonProps) {
  return (
    <button
      className={verified ? "primary-button success" : "primary-button"}
      disabled={!canVerify && !verified}
      type="submit"
    >
      {verified ? "验证成功" : checking ? "验证中..." : children}
    </button>
  );
}
