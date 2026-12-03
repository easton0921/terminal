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

To run either process by itself, use `npm start` for the API, or
`npm run dev --workspace frontend` for the frontend.

## Production build

```powershell
npm run build
```
