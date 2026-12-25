export interface VerifierProps {
  title: string;
  onVerified: () => void;
  verified: boolean;
  verifierSelector?: React.ReactNode;
}

export interface VerifierDefinition {
  id: string;
  title: string;
  description?: string;
  component: React.ComponentType<VerifierProps>;
}

export interface VerifierRegistry {
  register(definition: VerifierDefinition): void;
  getAll(): VerifierDefinition[];
  getById(id: string): VerifierDefinition | undefined;
}
