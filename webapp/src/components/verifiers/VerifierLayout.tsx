import { Steps } from "@mintlify/components";
import type { ComponentProps, ReactNode } from "react";
import type { VerifierProps } from "./types";

type FrameProps = Pick<VerifierProps, "title" | "verifierSelector"> & {
  intro: ReactNode;
  children: ReactNode;
};

export function VerifierFrame({ title, verifierSelector, intro, children }: FrameProps) {
  return (
    <div className="verify-form">
      <header className="verifier-header">
        <h2 className="verifier-title">{title}</h2>
        {verifierSelector}
        <p className="field-help">{intro}</p>
      </header>
      {children}
    </div>
  );
}

type LayoutProps = Omit<FrameProps, "children"> & {
  children: ComponentProps<typeof Steps>["children"];
};

export default function VerifierLayout({ children, ...props }: LayoutProps) {
  return (
    <VerifierFrame {...props}>
      <Steps className="verifier-steps">{children}</Steps>
    </VerifierFrame>
  );
}
