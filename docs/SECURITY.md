# Security Architecture

- **Password Hashing**: `scrypt` (`n=16384, r=8, p=1`) with per-account random 16-byte salts (`backend/app/security.py`).
- **Sessions**: Random 32-byte URL-safe tokens stored hashed (`SHA-256`) in `sessions`, delivered via `HttpOnly`, `SameSite=Strict` cookies (`Secure` when `APP_ENV=production`).
- **Authorization**:
  - Farmers may only access and mutate farms where `farms.owner == user.id`.
  - Experts may only access farms, cases, traces, surveillance clusters, and soil documents belonging to `users.org == user.org`.
  - SSE streams (`/api/v1/events/stream`) authenticate strictly via cookie—never URL query tokens.
- **Uploads**: Bounded to 5 MB; crop photos decoded via Pillow, EXIF-stripped, resized (`<=1400px`), and re-encoded as JPEG; soil downloads include `X-Content-Type-Options: nosniff` and `Cache-Control: private, no-store`.
