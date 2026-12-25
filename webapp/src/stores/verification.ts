import { create } from "zustand";
import { bytesToBase64 } from "../utils/binary";

const CHALLENGE_BYTE_LENGTH = 9;

type VerifyState = {
  verified: boolean;
  challenge: string;
  challengeCreatedAt: number;
  setVerified: (v: boolean) => void;
  generateChallenge: () => void;
  reset: () => void;
};

export const useVerificationStore = create<VerifyState>((set) => ({
  verified: false,
  challenge: "",
  challengeCreatedAt: 0,

  setVerified: (v) => set({ verified: v }),

  generateChallenge: () => {
    const bytes = new Uint8Array(CHALLENGE_BYTE_LENGTH);
    window.crypto.getRandomValues(bytes);
    set({ challenge: bytesToBase64(bytes), challengeCreatedAt: Date.now() });
  },

  reset: () => set({ verified: false, challenge: "", challengeCreatedAt: 0 }),
}));
