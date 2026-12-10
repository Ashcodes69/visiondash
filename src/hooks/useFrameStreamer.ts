"use client";

import { useEffect, useRef, useState } from "react";

// Settings you can tune
const TARGET_WIDTH = 480; // width of the picture we send (px)
const TARGET_FPS = 30; // max frames per second we send
const JPEG_QUALITY = 0.7; // 0 to 1, higher = better picture but bigger

type Options = {
  enabled: boolean; // camera runs only when this is true
  sendFrame: (data: Blob) => boolean; // from useVisionSocket
};

// 8 bytes that hold the capture time (big-endian), sent before each picture
function makeHeader(timestamp: number): ArrayBuffer {
  const header = new ArrayBuffer(8);
  new DataView(header).setFloat64(0, timestamp, false); // false = big-endian
  return header;
}

export function useFrameStreamer({ enabled, sendFrame }: Options) {
  const [cameraError, setCameraError] = useState<string | null>(null);

  // Keep the latest sendFrame in a ref so the camera does not restart
  // when the function changes
  const sendFrameRef = useRef(sendFrame);
  useEffect(() => {
    sendFrameRef.current = sendFrame;
  }, [sendFrame]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;
    let stream: MediaStream | null = null;
    let callbackId: number | null = null;
    let busy = false; // true while one frame is being turned into a JPEG
    let lastSentAt = 0;

    const video = document.createElement("video");
    video.muted = true;
    video.playsInline = true;

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    const minGapMs = 1000 / TARGET_FPS;

    function onFrame(
      now: DOMHighResTimeStamp,
      metadata: VideoFrameCallbackMetadata
    ) {
      if (cancelled) return;

      // Ask for the next camera frame first, so the loop never stops
      callbackId = video.requestVideoFrameCallback(onFrame);

      if (busy || !ctx || !video.videoWidth) return;
      if (now - lastSentAt < minGapMs * 0.8) return; // too soon, skip this one

      busy = true;
      lastSentAt = now;

      // Use the time the camera took the picture, if the browser gives it
      const timestamp = metadata.captureTime ?? now;

      const width = TARGET_WIDTH;
      const height = Math.round((TARGET_WIDTH * video.videoHeight) / video.videoWidth);
      if (canvas.width !== width) canvas.width = width;
      if (canvas.height !== height) canvas.height = height;

      ctx.drawImage(video, 0, 0, width, height);

      canvas.toBlob(
        (jpeg) => {
          if (jpeg && !cancelled) {
            sendFrameRef.current(new Blob([makeHeader(timestamp), jpeg]));
          }
          busy = false;
        },
        "image/jpeg",
        JPEG_QUALITY
      );
    }

    async function start() {
      setCameraError(null);

      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            frameRate: { ideal: 30 },
          },
          audio: false,
        });
      } catch {
        if (!cancelled) {
          setCameraError("Camera access was denied or no camera was found.");
        }
        return;
      }

      // The user may have stopped the session while we waited for the camera
      if (cancelled) {
        stream.getTracks().forEach((track) => track.stop());
        return;
      }

      try {
        video.srcObject = stream;
        await video.play();
      } catch {
        if (!cancelled) setCameraError("Could not start the camera video.");
        return;
      }

      if (!cancelled) {
        callbackId = video.requestVideoFrameCallback(onFrame);
      }
    }

    start();

    // Cleanup: runs when the session stops or the page closes
    return () => {
      cancelled = true;
      if (callbackId !== null) video.cancelVideoFrameCallback(callbackId);
      stream?.getTracks().forEach((track) => track.stop()); // camera light off
      video.srcObject = null;
    };
  }, [enabled]);

  return { cameraError };
}