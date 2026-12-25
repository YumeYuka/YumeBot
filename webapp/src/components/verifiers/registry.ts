import type { VerifierDefinition, VerifierRegistry } from "./types";

const verifiers: VerifierDefinition[] = [];

export const verifierRegistry: VerifierRegistry = {
  register(definition) {
    if (!verifiers.some((v) => v.id === definition.id)) {
      verifiers.push(definition);
    }
  },

  getAll() {
    return verifiers;
  },

  getById(id) {
    return verifiers.find((v) => v.id === id);
  },
};
