# Mobile Connectivity & Local HTTPS Setup

- Browser requests always route to same-origin `/api/v1/*` proxied by Next.js (`next.config.mjs`) to `API_ORIGIN` (`http://127.0.0.1:8010` locally). Never hardcode `localhost` in browser JavaScript for physical-phone calls.
- Service workers, PWA installation, `navigator.mediaDevices.getUserMedia` (microphone), and live camera capture require a **secure context** (`https://` or `http://localhost`).
- To test on a physical phone over Wi-Fi:
  1. Start FastAPI on `127.0.0.1:8010` and Next.js on `--hostname 0.0.0.0 --port 3000`.
  2. Terminate TLS in front of port `3000` (e.g., Caddy/mkcert reverse proxy) so the phone opens `https://<LAN-IP>/mr/farmer`.
  3. Plain `http://<LAN-IP>:3000` still supports file picker upload (`<input type="file">`), forms, and API sync, while native microphone/camera APIs depend on browser secure-context rules.

## Pair a phone for a crop observation

In the expert dashboard, choose **Connect mobile camera**, select the farm, then scan the QR code with the phone. The farmer workspace also offers pairing under **Expert cases**. Alternatively open the link directly, or visit `/en/scan`, `/mr/scan` or `/hi/scan` on the same installation and enter the six-digit code. The farm and current planting are fixed when the invitation is issued. On the phone, choose **Start camera** or select a photograph, optionally dictate or type a note, then choose **Analyze crop**. Both screens show the same case number. An expert can close the dialog, reply under **Expert cases**, and the connected phone receives the reply.

### Launch an isolated HTTPS demo

Run each block from the repository root in a separate terminal. Start the tunnel first so its actual hostname is available. With Homebrew, install the tunnel client once using `brew install cloudflared`.

```sh
cloudflared tunnel --url http://127.0.0.1:3000
```

Paste the printed HTTPS origin at the prompt below. The model installer verifies the graph, external weights and class names. The migration and server must use the same demo environment.

```sh
python3 ml/install_pilot_model.py
cd backend
export DEMO_MODE=true
export DEMO_DATABASE_URL=sqlite:///kisanmitra-demo.db
export VISION_MODEL_PATH=../models/conc/model.onnx
read -r PUBLIC_APP_URL
export PUBLIC_APP_URL
uv sync --extra vision
uv run alembic upgrade head
uv run uvicorn app.main:api --host 127.0.0.1 --port 8010
```

```sh
cd frontend
npm ci
API_ORIGIN=http://127.0.0.1:8010 npm run build
API_ORIGIN=http://127.0.0.1:8010 npm run start -- --hostname 127.0.0.1 --port 3000
```

Open `http://localhost:3000/en/dashboard` on the laptop. A tunnel hostname change requires restarting FastAPI with the new `PUBLIC_APP_URL` and generating a new invitation. A desktop opened directly at a phone-reachable origin can also generate links from that origin when the setting is empty. Loopback addresses are excluded from QR links.

### Connection lifetime and access

The invitation expires in five minutes and either credential can redeem it once. The phone receives a 20-minute, HttpOnly cookie scoped to the scanner API. It may submit one observation and retrieve that observation's photo and expert reply. Closing the desktop dialog keeps the session active. Disconnecting revokes the phone's access. The case remains in the normal authorized farm history.

The dashboard listens for farm events and checks the open pairing session every three seconds. The phone checks the reviewed result every 2.5 seconds while connected. Polling also supports Cloudflare Quick Tunnels, which do not carry SSE. Private API responses are outside the service worker cache. [Cloudflare Quick Tunnel limitations](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/)

## Saved photographs and reports

The phone scanner offers **Upload from gallery** before the camera controls. Select a JPEG, PNG or WebP photograph already saved on the device, check the displayed farm and crop, and submit with **Analyze crop**. The same result card on the phone, desktop and case history offers **Download report**. This downloads a self-contained HTML file with the authorized crop image, case ID, farm, crop, timestamp, prediction scores, model metadata and current expert review. It can be opened offline in a browser and printed to PDF. A newly posted expert reply requires downloading the report again. A failed or expired image request displays a retry message.
