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

const DEFAULT_VERIFIER_ID = "mihoyo";

interface VerifierSelectorProps {
  onVerified: () => void;
  onVerificationReset: () => void;
  verified: boolean;
}

function getVerifierIcon(id: string): string {
  if (id === "ssh-signature") return "key-round";
  if (id === "mihoyo") return "gamepad-2";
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
  const [activeId, setActiveId] = useState(defaultVerifier?.id ?? "");

  if (verifiers.length === 0) {
    return <p>暂无可用的验证方式</p>;
  }

  const items = verifiers.map((v) => ({
    title: v.title,
    content: v.description ?? v.title,
    active: v.id === activeId,
  }));

  const activeVerifier = verifiers.find((v) => v.id === activeId) ?? verifiers[0];

  const selectVerifier = (id: string) => {
    if (id === activeId || !verifiers.some((v) => v.id === id)) return;
    setActiveId(id);
    onVerificationReset();
  };

  const verifierSelector = verifiers.length > 1 && (
    <DropdownMenu>
      <DropdownMenuTrigger aria-label="切换验证方式" className="verifier-view-trigger">
        <div className="verifier-view-trigger-main">
          <span className="verifier-view-trigger-icon" aria-hidden="true">
            <Icon icon={getVerifierIcon(activeVerifier.id)} iconLibrary="lucide" size={15} />
          </span>
          <span className="verifier-view-trigger-label">{activeVerifier.title}</span>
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
            isSelected={v.id === activeId}
            onSelect={() => selectVerifier(v.id)}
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
            title={v.title}
            onVerified={onVerified}
            verified={verified}
            verifierSelector={verifierSelector}
            selectVerifier={selectVerifier}
          />
        </View>
      ))}
    </section>
  );
}
