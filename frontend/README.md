# Terminal application

Terminal application with an Express API and React frontend.

## Project structure

```text
backend/
  app.js
  app/
  package.json
frontend/
  src/
  package.json
.env
.env.example
package.json
node_modules/
```

The backend and frontend are npm workspaces. Their dependencies are declared
in their respective `package.json` files and installed into the root
`node_modules`. The root `package.json` coordinates commands for both.

## Run the frontend and API together

From the `terminal` project directory:

```powershell
npm install
npm run dev
```

Open [http://localhost:6044](http://localhost:6044). The `dev` script starts
the Express API and Vite together. Both read the root `.env`; there is no
separate frontend or backend `.env`. Vite forwards `/api` requests to the
backend using the root `PORT` value (default `3000`).
The example environment sets `FRONTEND_PORT=6044` (Vite uses `5173` if it is
unset).
After a verification link is used, the API redirects to the frontend sign-in
page with a confirmation message. Set `FRONTEND_URL` when the frontend is
served from a different origin; otherwise the API uses `localhost` and
`FRONTEND_PORT`.

Before starting the API, make sure `.env` is configured with a working
PostgreSQL connection and a `JWT_SECRET` of at least 32 bytes. Email delivery
must also be configured for registration verification messages. New accounts
must verify their email before they can sign in. Vite only exposes variables
prefixed with `VITE_` to browser code, so keep secrets such as database and
SMTP credentials unprefixed.

## Frontend authentication

The frontend supports registration, sign-in, email verification, OTP-based
password recovery, profile edits, and authenticated password changes. Updating
the account email sends a new verification link. Email verification is
completed by opening the link from the email; the API redirects back to the
frontend with a confirmation message.

The frontend routes are `/register`, `/login`, `/forgot-password`, `/dashboard`,
and `/profile`. The root URL redirects to `/register`; `/dashboard` and
`/profile` require an active sign-in session.

## Cookie-based authentication

After login, the API sets short-lived access and rotating refresh tokens in
`HttpOnly`, `SameSite=Strict` cookies. The browser sends the cookies
automatically; frontend JavaScript does not read or attach bearer tokens. Access
tokens expire after 10 minutes, and refresh tokens expire after 7 days. The
Axios client refreshes a session after an access-token `401`, and logout revokes
the current refresh token.

Apply the refresh-token table migration once before starting the updated backend:

```powershell
psql "$env:DATABASE_URL" -f .\backend\app\migrations\20261209-create-refresh-tokens.sql
```

In production, use HTTPS and configure `CORS_ORIGINS` for the frontend origin.
Even with `HttpOnly`, a browser owner can inspect their own cookies in developer
tools; this prevents frontend JavaScript from reading tokens, not the user from
seeing their own browser state.

Auth requests use the shared Axios client in `src/api/httpClient.js`. Its
response interceptor decrypts API replies and extracts API error messages
consistently.

## Live chat and notifications

Signed-in, email-verified users can chat with other verified users. Chat history
and unread counts are stored in the database; Socket.IO provides online status
and live updates. With `DATABASE_SYNC_ALTER=true`, the backend creates or updates
the chat tables when it starts.

In-app notifications work without extra keys. Browser push needs VAPID keys in
the root `.env` (never commit these values):

```powershell
node -e "console.log(require('web-push').generateVAPIDKeys())"
```

Set the generated `publicKey` as `VAPID_PUBLIC_KEY`, `privateKey` as
`VAPID_PRIVATE_KEY`, and set `VAPID_SUBJECT` to a contact email or site URL.
The browser asks for notification permission when the user enables push from
the Chat page. If the VAPID values are missing, live chat and in-app
notifications still work, while browser push remains unavailable.

## API response format

Backend JSON endpoints use `sendApiResponse` from
`backend/app/utils/api-response.js` so success and error replies share the
`{ statusCode, message, data }` shape. Validation details are returned inside
`data`. When API encryption is enabled, the API encryption middleware encrypts
this response envelope before it is sent. Non-JSON verification redirects are
not API JSON responses.

## Optional encrypted API demo

To enable the AES-CBC API transport demo, set `API_ENCRYPTION_KEY` and
`VITE_API_ENCRYPTION_KEY` in the root `.env` to the same base64-encoded,
random 32-byte key. The frontend Axios client encrypts JSON request bodies and
decrypts authenticated JSON responses. Generate a value with
`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.

`VITE_` variables are shipped to browsers and can be read by users. This shared
key is for demonstration only; it is not secret, authentication, or a substitute
for HTTPS, JWT, or authorization checks. Do not rely on it to protect production
API data.

To run either process by itself, use `npm start` for the API, or
`npm run dev --workspace frontend` for the frontend.

## Production build

```powershell
npm run build
```
