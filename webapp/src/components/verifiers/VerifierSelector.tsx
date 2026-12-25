import { useMemo, useState } from "react";
import { verifierRegistry } from "./registry";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  Icon,
  View,
} from "@mintlify/components";
import "./register";

const DEFAULT_VERIFIER_ID = "quiz";

interface VerifierSelectorProps {
  onVerified: () => void;
  onVerificationReset: () => void;
  verified: boolean;
}

function getVerifierIcon(id: string): string {
  if (id === "core-dev-links") return "users-round";
  if (id === "ssh-signature") return "key-round";
  if (id === "quiz") return "gamepad-2";
  return "circle-check";
}

export default function VerifierSelector({
  onVerified,
  onVerificationReset,
  verified,
}: VerifierSelectorProps) {
  const verifiers = useMemo(() => verifierRegistry.getAll(), []);
  const defaultVerifier =
    verifiers.find((verifier) => verifier.id === DEFAULT_VERIFIER_ID) ?? verifiers[0];
  const [activeTitle, setActiveTitle] = useState(defaultVerifier?.title ?? "");

  if (verifiers.length === 0) {
    return <p>暂无可用的验证方式</p>;
  }

  const items = verifiers.map((v) => ({
    title: v.title,
    content: v.description ?? v.title,
    active: v.title === activeTitle,
  }));

  const activeVerifier = verifiers.find((v) => v.title === activeTitle) ?? verifiers[0];

  const selectVerifier = (title: string) => {
    if (title === activeTitle) return;
    setActiveTitle(title);
    onVerificationReset();
  };

  const verifierSelector = verifiers.length > 1 && (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="切换验证方式" className="verifier-view-trigger">
        <div className="verifier-view-trigger-main">
          <span className="verifier-view-trigger-icon" aria-hidden="true">
            <Icon icon={getVerifierIcon(activeVerifier.id)} iconLibrary="lucide" size={15} />
          </span>
          <span className="verifier-view-trigger-label">{activeTitle}</span>
        </div>
        <div className="verifier-view-trigger-arrow" aria-hidden="true">
          <span className="verifier-view-trigger-chevron" />
        </div>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="verifier-view-menu" sideOffset={8}>
        {verifiers.map((v) => (
          <DropdownMenuItem
            key={v.id}
            className="verifier-view-item"
            isSelected={v.title === activeTitle}
            onSelect={() => selectVerifier(v.title)}
          >
            <span className="verifier-view-item-content">
              <span className="verifier-view-item-icon" aria-hidden="true">
                <Icon icon={getVerifierIcon(v.id)} iconLibrary="lucide" size={16} />
              </span>
              <span className="verifier-view-item-copy">
                <span className="verifier-view-item-title">{v.title}</span>
                {v.description && (
                  <span className="verifier-view-item-description">{v.description}</span>
                )}
              </span>
            </span>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <section className="panel">
      {verifiers.map((v) => (
        <View key={v.id} title={v.title} items={items} className="verifier-view">
          <v.component
            onVerified={onVerified}
            verified={verified}
            verifierSelector={verifierSelector}
          />
        </View>
      ))}
    </section>
  );
}
