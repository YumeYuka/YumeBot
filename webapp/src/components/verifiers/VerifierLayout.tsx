import { Steps } from "@mintlify/components";
import type { ComponentProps, ReactNode } from "react";
import type { VerifierProps } from "./types";

type LayoutProps = Pick<VerifierProps, "title" | "verifierSelector"> & {
  intro: ReactNode;
  children: ComponentProps<typeof Steps>["children"];
};

export default function VerifierLayout({ title, verifierSelector, intro, children }: LayoutProps) {
  return (
    <div className="verify-form">
      <header className="verifier-header">
        <h2 className="verifier-title">{title}</h2>
        {verifierSelector}
        <p className="field-help">{intro}</p>
      </header>
      <Steps className="verifier-steps">{children}</Steps>
    </div>
  );
}
