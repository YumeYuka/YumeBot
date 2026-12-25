import { useEffect, useRef } from "react";

const OTP_LENGTH = 6;

interface OtpInputProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
  autoFocus?: boolean;
}

export default function OtpInput({
  value,
  onChange,
  disabled = false,
  autoFocus = false,
}: OtpInputProps) {
  const inputs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    if (!disabled && autoFocus && value.length === 0) inputs.current[0]?.focus();
  }, [disabled, autoFocus, value.length]);

  function focus(index: number) {
    inputs.current[Math.min(Math.max(index, 0), OTP_LENGTH - 1)]?.focus();
  }

  function applyDigits(index: number, digits: string) {
    const next = (value.slice(0, index) + digits).slice(0, OTP_LENGTH);
    onChange(next);
    focus(next.length);
  }

  return (
    <div className="otp-input" role="group" aria-label="6 位验证码">
      {Array.from({ length: OTP_LENGTH }, (_, index) => (
        <input
          key={index}
          ref={(element) => {
            inputs.current[index] = element;
          }}
          value={value[index] ?? ""}
          disabled={disabled}
          inputMode="numeric"
          autoComplete={index === 0 ? "one-time-code" : "off"}
          pattern="[0-9]*"
          maxLength={1}
          aria-label={`验证码第 ${index + 1} 位`}
          onChange={(event) => {
            const digits = event.target.value.replace(/\D/g, "");
            if (!digits) {
              onChange(value.slice(0, index));
              focus(index);
              return;
            }
            applyDigits(index, digits);
          }}
          onKeyDown={(event) => {
            if (event.key === "Backspace") {
              event.preventDefault();
              const next = value.slice(0, Math.max(0, value.length - 1));
              onChange(next);
              focus(next.length);
            } else if (event.key === "ArrowLeft") {
              event.preventDefault();
              focus(index - 1);
            } else if (event.key === "ArrowRight") {
              event.preventDefault();
              focus(index + 1);
            } else if (
              /^\d$/.test(event.key) &&
              !event.ctrlKey &&
              !event.metaKey &&
              !event.altKey
            ) {
              event.preventDefault();
              const next = (value.slice(0, index) + event.key + value.slice(index + 1)).slice(
                0,
                OTP_LENGTH,
              );
              onChange(next);
              focus(index + 1);
            }
          }}
          onPaste={(event) => {
            event.preventDefault();
            const digits = event.clipboardData.getData("text").replace(/\D/g, "");
            if (!digits) return;
            const start = digits.length >= OTP_LENGTH ? 0 : index;
            const next = (value.slice(0, start) + digits).slice(0, OTP_LENGTH);
            onChange(next);
            focus(next.length);
          }}
          onFocus={(event) => event.target.select()}
        />
      ))}
    </div>
  );
}
