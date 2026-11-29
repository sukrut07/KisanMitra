# Mobile Connectivity & Local HTTPS Setup

- Browser requests always route to same-origin `/api/v1/*` proxied by Next.js (`next.config.mjs`) to `API_ORIGIN` (`http://127.0.0.1:8010` locally). Never hardcode `localhost` in browser JavaScript for physical-phone calls.
- Service workers, PWA installation, `navigator.mediaDevices.getUserMedia` (microphone), and live camera capture require a **secure context** (`https://` or `http://localhost`).
- To test on a physical phone over Wi-Fi:
  1. Start FastAPI on `127.0.0.1:8010` and Next.js on `--hostname 0.0.0.0 --port 3000`.
  2. Terminate TLS in front of port `3000` (e.g., Caddy/mkcert reverse proxy) so the phone opens `https://<LAN-IP>/mr/farmer`.
  3. Plain `http://<LAN-IP>:3000` still supports file picker upload (`<input type="file">`), forms, and API sync, while native microphone/camera APIs depend on browser secure-context rules.
