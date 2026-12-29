import { create } from "zustand";

type VerifyState = {
  verified: boolean;
  setVerified: (v: boolean) => void;
};

export const useVerificationStore = create<VerifyState>((set) => ({
  verified: false,

  setVerified: (v) => set({ verified: v }),
}));
