import { useMemo, useState } from "react";
import { verifierRegistry } from "./registry";
import { View } from "@mintlify/components";
import VerifierDropdown from "./VerifierDropdown";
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

  const selectVerifier = (id: string) => {
    if (id === activeId || !verifiers.some((v) => v.id === id)) return;
    setActiveId(id);
    onVerificationReset();
  };

  const verifierSelector = verifiers.length > 1 && (
    <VerifierDropdown
      label="切换验证方式"
      value={activeId}
      onChange={selectVerifier}
      options={verifiers.map((v) => ({
        value: v.id,
        title: v.title,
        icon: getVerifierIcon(v.id),
        description: v.description,
      }))}
    />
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
