import { useEffect } from "react";
import { useVerificationStore } from "../stores/verification";
import backgroundImage from "../assets/background.png";
import { initializeTelegramMiniApp } from "../services/telegramMiniApp";
import VerifierSelector from "../components/verifiers/VerifierSelector";

export default function HomeView() {
  const { verified, setVerified } = useVerificationStore();

  useEffect(() => {
    initializeTelegramMiniApp();
  }, []);

  return (
    <main className="home-shell">
      <section className="hero" style={{ backgroundImage: `url(${backgroundImage})` }}>
        <div className="hero-content">
          <h2>OOM. WG.</h2>
          <p className="hero-tagline">这里是一切的开始，在仰望星空的同时，也悄然承载着一点点回忆</p>
        </div>
      </section>

      <VerifierSelector
        onVerified={() => setVerified(true)}
        onVerificationReset={() => setVerified(false)}
        verified={verified}
      />
    </main>
  );
}
