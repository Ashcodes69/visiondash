"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { ConnectionStatus, VisionEvent } from "@/types/vision";

const DEFAULT_WS_URL =
  process.env.NEXT_PUBLIC_VISION_WS_URL || "ws://localhost:8000/ws/vision";

// If more than this is queued in the socket, drop frames instead of piling up lag
const MAX_BUFFERED_BYTES = 256 * 1024;

type ControlMessage = "clear_morse" | "clear_all";

export function useVisionSocket(wsUrl: string = DEFAULT_WS_URL) {
  const [connectionStatus, setConnectionStatus] =
    useState<ConnectionStatus>("disconnected");
  const [sessionActive, setSessionActive] = useState(false);
  const [isDetected, setIsDetected] = useState(false);
  const [eyesClosed, setEyesClosed] = useState(false);
  const [blinkPulse, setBlinkPulse] = useState(false);
  const [morseBuffer, setMorseBuffer] = useState("");
  const [decodedText, setDecodedText] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const socketRef = useRef<WebSocket | null>(null);
  const pulseTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const triggerBlinkPulse = useCallback(() => {
    setBlinkPulse(true);
    if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
    pulseTimeoutRef.current = setTimeout(() => setBlinkPulse(false), 280);
  }, []);

  // The backend owns the Morse buffer, so "blink" only drives the visual pulse.
  const handleEvent = useCallback(
    (event: VisionEvent) => {
      switch (event.type) {
        case "detection":
          setIsDetected(event.faceDetected);
          setEyesClosed(event.eyesClosed);
          break;
        case "blink":
          triggerBlinkPulse();
          break;
        case "morse_update":
          setMorseBuffer(event.morse);
          break;
        case "text_update":
          setDecodedText((prev) =>
            event.append ? `${prev}${event.text}` : event.text,
          );
          break;
        case "error":
          setErrorMessage(event.message);
          break;
      }
    },
    [triggerBlinkPulse],
  );

  const startSession = useCallback(() => {
    // Guard against double clicks / StrictMode double effects
    if (socketRef.current) return;

    setErrorMessage(null);
    setSessionActive(true);
    setConnectionStatus("connecting");

    try {
      const ws = new WebSocket(wsUrl);
      socketRef.current = ws;

      // Every handler ignores events from a socket that is no longer current
      const isCurrent = () => socketRef.current === ws;

      ws.onopen = () => {
        if (!isCurrent()) return;
        setConnectionStatus("connected");
      };

      ws.onmessage = (msg) => {
        if (!isCurrent() || typeof msg.data !== "string") return;
        try {
          handleEvent(JSON.parse(msg.data) as VisionEvent);
        } catch {
          // Ignore malformed messages
        }
      };

      ws.onerror = () => {
        if (!isCurrent()) return;
        setConnectionStatus("error");
        setErrorMessage("Backend unreachable — running in local preview mode.");
      };

      ws.onclose = () => {
        if (!isCurrent()) return;
        socketRef.current = null;
        // A closed socket means the session is over
        setSessionActive(false);
        setConnectionStatus((prev) =>
          prev === "error" ? "error" : "disconnected",
        );
        setIsDetected(false);
        setEyesClosed(false);
      };
    } catch {
      socketRef.current = null;
      setSessionActive(false);
      setConnectionStatus("error");
      setErrorMessage("Could not initialize WebSocket connection.");
    }
  }, [wsUrl, handleEvent]);

  const stopSession = useCallback(() => {
    const ws = socketRef.current;
    // Clear the ref first so the old socket's async onclose is ignored
    socketRef.current = null;
    ws?.close();

    setSessionActive(false);
    setConnectionStatus("disconnected");
    setIsDetected(false);
    setEyesClosed(false);
  }, []);

  const toggleSession = useCallback(() => {
    if (sessionActive) {
      stopSession();
    } else {
      startSession();
    }
  }, [sessionActive, startSession, stopSession]);

  // Sends one camera frame. Returns false if the frame was dropped.
  const sendFrame = useCallback((data: Blob | ArrayBuffer): boolean => {
    const ws = socketRef.current;
    if (!ws || ws.readyState !== WebSocket.OPEN) return false;
    if (ws.bufferedAmount > MAX_BUFFERED_BYTES) return false;
    ws.send(data);
    return true;
  }, []);

  const sendControl = useCallback((type: ControlMessage) => {
    const ws = socketRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type }));
    }
  }, []);

  // Text Controls
  const backspaceText = useCallback(() => {
    setDecodedText((prev) => prev.slice(0, -1));
  }, []);

  // These also tell the backend, otherwise it keeps the partial letter
  const clearMorse = useCallback(() => {
    setMorseBuffer("");
    sendControl("clear_morse");
  }, [sendControl]);

  const clearAllText = useCallback(() => {
    setDecodedText("");
    setMorseBuffer("");
    sendControl("clear_all");
  }, [sendControl]);

  // Local sandbox simulator (preview mode only, never used on the real path)
  const simulateBlink = useCallback(
    (signal: "." | "-") => {
      setIsDetected(true);
      setEyesClosed(true);
      setTimeout(
        () => {
          setEyesClosed(false);
          triggerBlinkPulse();
          setMorseBuffer((prev) => (prev ? `${prev} ${signal}` : signal));
        },
        signal === "." ? 150 : 350,
      );
    },
    [triggerBlinkPulse],
  );

  const simulateCommitLetter = useCallback((char: string) => {
    setMorseBuffer("");
    setDecodedText((prev) => `${prev}${char}`);
  }, []);

  useEffect(() => {
    return () => {
      const ws = socketRef.current;
      socketRef.current = null;
      ws?.close();
      if (pulseTimeoutRef.current) clearTimeout(pulseTimeoutRef.current);
    };
  }, []);

  return {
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
    // Mock helpers for UI testing
    setIsDetected,
    setEyesClosed,
    simulateBlink,
    simulateCommitLetter,
  };
}
