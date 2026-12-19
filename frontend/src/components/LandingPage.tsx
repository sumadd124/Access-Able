import React from "react";
import { IrisScroll } from "./ui/iris-scroll";

interface LandingPageProps {
  onOpenMap: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenMap }) => {
  const scrollToClosing = () => {
    const el = document.getElementById("accessable-closing");
    if (el) {
      el.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F5EE] text-[#143629]">
      {/* Minimal Floating Header */}
      <header className="fixed left-0 right-0 top-0 z-40 flex items-center justify-between px-6 py-4 sm:px-10">
        <span className="rounded-full bg-[#F7F5EE]/90 px-3 py-1 text-sm font-semibold tracking-tight text-[#143629] backdrop-blur-sm">
          AccessAble
        </span>
        <button
          type="button"
          onClick={onOpenMap}
          className="rounded-full border border-[#D8D4C8] bg-[#F7F5EE]/90 px-3.5 py-1.5 text-xs font-medium text-[#143629] backdrop-blur-sm transition hover:border-[#143629]"
        >
          Open the Map →
        </button>
      </header>

      {/* Opening IrisScroll Experience */}
      <IrisScroll
        text="A city isn't open until you know what's waiting at the door."
        at={7}
        length={2}
        ground="#F7F5EE"
        ink="#143629"
        weight={600}
      >
        <h1 className="text-3xl font-semibold tracking-tight text-[#F7F5EE] sm:text-5xl sm:leading-[1.12]">
          See what&apos;s available. Know what&apos;s missing.
        </h1>

        <p className="mt-5 text-base leading-relaxed text-[#D8E7DF] sm:text-lg">
          Before you step out, you shouldn&apos;t have to rely on guesswork or
          outdated pins. AccessAble turns real photos and live place data into
          plain-English Day and Night checklists — with faces blurred, metadata
          stripped, and every report open for the community to confirm.
        </p>

        <div className="mt-8 flex flex-wrap items-center gap-3 sm:justify-center">
          <button
            type="button"
            onClick={onOpenMap}
            className="rounded-lg bg-[#F7F5EE] px-5 py-3 text-sm font-semibold text-[#143629] transition hover:bg-white"
          >
            Open the Map →
          </button>

          <button
            type="button"
            onClick={scrollToClosing}
            className="rounded-lg border border-[#F7F5EE]/45 px-5 py-3 text-sm font-medium text-[#F7F5EE] transition hover:border-[#F7F5EE] hover:bg-[#F7F5EE]/10"
          >
            See how it works ↓
          </button>
        </div>
      </IrisScroll>

      {/* Closing Section */}
      <section
        id="accessable-closing"
        className="flex min-h-[60svh] flex-col items-center justify-center border-t border-[#F7F5EE]/15 bg-[#143629] px-6 py-20 text-center text-[#F7F5EE] sm:px-10"
      >
        <p className="max-w-3xl text-3xl font-semibold tracking-tight sm:text-5xl sm:leading-[1.15]">
          Day check. Night check. Verified by Pune.
        </p>

        <div className="mt-8">
          <button
            type="button"
            onClick={onOpenMap}
            className="rounded-lg bg-[#F7F5EE] px-6 py-3 text-sm font-semibold text-[#143629] transition hover:bg-white"
          >
            Open the Map →
          </button>
        </div>
      </section>
    </div>
  );
};
