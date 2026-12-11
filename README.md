# VisionDash Frontend

Next.js web interface for VisionDash. It captures webcam frames, streams them to the FastAPI backend over WebSockets, and displays real-time face tracking, blink pulses, the Morse buffer, and the decoded text.

**Backend repo:** `https://github.com/Ashcodes69/VISION-DASH_backend` (it must be running for this app to work)

https://github.com/user-attachments/assets/315e80d7-4101-4cf2-8160-30fc458a4a30

## Features

- **Live session control:** start and stop camera streaming and the WebSocket connection from the header.
- **Visual feedback (`VisionFace`):** shows face lock status, open and closed eye state, and a pulse on every detected dot or dash.
- **Morse and text readouts:** shows the active Morse signal buffer and the decoded text, with Copy, Backspace, Clear Signal, and Clear All actions.

## Tech Stack

Next.js (App Router), React, TypeScript, Tailwind CSS v4. Browser APIs: `getUserMedia`, Canvas, WebSocket.

## Key Files

- `src/app/page.tsx` — main dashboard combining `Header`, `VisionFace`, and the `DisplayBox` panels.
- `src/components/layout/Header.tsx` — navigation bar with connection and detection status badges and the session toggle.
- `src/components/layout/VisionFace.tsx` — the animated face and eyes.
- `src/components/ui/` — reusable `Button`, `DisplayBox`, and `StatusBadge` components.
- `src/hooks/useVisionSocket.ts` — manages the WebSocket lifecycle, incoming vision events, and outgoing clear commands.
- `src/hooks/useFrameStreamer.ts` — captures webcam frames and sends timestamped binary JPEG payloads (about 480 px wide). Frames are dropped when the connection is busy, so delay does not build up.
- `src/types/vision.ts` — shared TypeScript types for `VisionState` and `VisionEvent`.

## Setup

Requirements: Node.js 20 or newer, a webcam, and a modern browser.

```bash
git clone https://github.com/Ashcodes69/visiondash.git
cd visiondash
npm install
```

Make sure the backend is running at `ws://localhost:8000/ws/vision`. To use a different address, create a `.env.local` file:

```
NEXT_PUBLIC_VISION_WS_URL=ws://localhost:8000/ws/vision
```

This value is read when the dev server starts, so restart it after changing the file.

## Running Locally

```bash
npm run dev
```

Open `http://localhost:3000`, allow webcam access, and click Start Session.

The camera works on `localhost` without HTTPS. On any other address the browser requires HTTPS for the camera, and the WebSocket address must then use `wss://`.

## How to Blink Morse Code

- **Dot (`.`):** a deliberate short blink (about 0.25 to 0.6 s)
- **Dash (`-`):** a deliberate long blink (about 0.6 to 3.0 s)
- **Commit a letter:** keep your eyes open for about 1.5 s
- **Add a space:** keep your eyes open for about 3.0 s

These are the defaults from the backend's `app/config.py`. Everyone blinks differently, so you can adjust them there.

## Troubleshooting

- **"Backend unreachable" message:** the backend is not running or is on another port. Start it, or set `NEXT_PUBLIC_VISION_WS_URL`.
- **Camera light is off, or the face never locks on:** in the browser's camera permission popup, check that the correct camera is selected (not a phone or a virtual camera), and that no other app is using it.
- **Camera permission message:** click the lock icon in the address bar and set Camera to Allow. Also check your operating system's camera privacy settings.

## Privacy

The camera image is sent only to the backend address you configure (your own computer by default). Nothing is saved.


