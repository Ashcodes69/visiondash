"use client";

import React, { useState } from "react";
import { Header } from "@/components/layout/Header";
import { VisionFace } from "@/components/layout/VisionFace";
import { DisplayBox } from "@/components/ui/DisplayBox";
import { Button } from "@/components/ui/Button";
import { useVisionSocket } from "@/hooks/useVisionSocket";
import { useFrameStreamer } from "@/hooks/useFrameStreamer";

export default function HomePage() {
  const {
    connectionStatus,
    sessionActive,
    isDetected,
    eyesClosed,
    blinkPulse,
    morseBuffer,
    decodedText,
    errorMessage,
    toggleSession,
    sendFrame,
    backspaceText,
    clearMorse,
    clearAllText,
  } = useVisionSocket();

  const { cameraError } = useFrameStreamer({
    enabled: connectionStatus === "connected",
    sendFrame,
  });

  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    if (!decodedText) return;
    await navigator.clipboard.writeText(decodedText);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const activeBannerMessage = cameraError || errorMessage;

  return (
    <div className="flex min-h-screen flex-col bg-void text-spectral">
      <Header
        connectionStatus={connectionStatus}
        sessionActive={sessionActive}
        isDetected={isDetected}
        onToggleSession={toggleSession}
      />

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col items-center justify-between gap-8 px-4 py-8 sm:px-6 sm:py-12">
        {/* Subtle Connection / Camera Notice */}
        {activeBannerMessage && (
          <div className="w-full rounded-md border border-border-structural/60 bg-surface/60 px-4 py-2 text-center text-xs text-slate-hud">
            {activeBannerMessage}
          </div>
        )}

        {/* Central White Vision Interface */}
        <section className="flex flex-1 flex-col items-center justify-center py-4">
          <VisionFace
            isDetected={isDetected}
            eyesClosed={eyesClosed}
            blinkPulse={blinkPulse}
          />
        </section>

        {/* Morse & Converted Text Panels */}
        <section className="flex w-full flex-col gap-4">
          {/* Compact Morse Signal Buffer */}
          <DisplayBox
            label="Morse Signal"
            value={morseBuffer}
            placeholder="•  —  waiting for blink sequence"
            monospace
            active={Boolean(morseBuffer)}
            minHeightClass="min-h-[68px]"
            actions={
              morseBuffer && (
                <Button variant="ghost" size="sm" onClick={clearMorse}>
                  Clear Signal
                </Button>
              )
            }
          />

          {/* Primary Converted Text Readout */}
          <DisplayBox
            label="Converted Text"
            value={decodedText}
            placeholder="Decoded message will appear here..."
            active={isDetected}
            minHeightClass="min-h-[140px]"
            actions={
              <>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleCopy}
                  disabled={!decodedText}
                >
                  {copied ? "Copied" : "Copy"}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={backspaceText}
                  disabled={!decodedText}
                >
                  Backspace
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  onClick={clearAllText}
                  disabled={!decodedText && !morseBuffer}
                >
                  Clear All
                </Button>
              </>
            }
          />
        </section>
      </main>
    </div>
  );
}
