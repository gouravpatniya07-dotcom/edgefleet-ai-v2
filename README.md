# EdgeFleet AI — Split Frontend (Vercel) + Backend (Render)

This project is organized into two independent deployable folders:

- `frontend/` — Vite + React + Three.js 3D/2D Fleet Dashboard & Mobile Dispatcher PWA (`/mobile`) -> **Deploy on Vercel**
- `backend/` — Express + WebSockets (`/fleet-ws`, `/live`) + Gemini AI + Device Manager -> **Deploy on Render**

---

## 1. Deploy Backend on Render (`backend/`)

1. Push this repository to GitHub.
2. In **Render Dashboard** -> **New +** -> **Web Service** (or use **Blueprint** to auto-read `render.yaml`).
3. Settings:
   - **Root Directory:** `backend`
   - **Build Command:** `npm install --include=dev && npm run build`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
4. Environment Variables:
   - `NODE_ENV` = `production`
   - `GEMINI_API_KEY` = `<your Gemini API key>`
   - `CORS_ORIGIN` = `*` (or your exact Vercel URL, e.g. `https://edgefleet-ai.vercel.app`)
5. Deploy and copy your live Render backend URL (e.g. `https://edgefleet-ai-backend.onrender.com`).

---

## 2. Deploy Frontend on Vercel (`frontend/`)

1. In **Vercel Dashboard** -> **Add New Project** -> import the same GitHub repository.
2. Set **Root Directory** to `frontend`.
   - Framework Preset: `Vite` (auto-detected via `frontend/vercel.json`)
   - Output Directory: `dist`
3. Add Environment Variable:
   - `VITE_BACKEND_URL` = `https://edgefleet-ai-backend.onrender.com` *(exact Render URL, no trailing slash)*
4. Deploy! Both `/` (3D Dashboard) and `/mobile` (Mobile Dispatcher App) will be live over HTTPS.
5. For **Google Sign-In**, add your live Vercel domain (e.g. `edgefleet-ai.vercel.app`) in **Firebase Console -> Authentication -> Settings -> Authorized domains**.

---

## 3. Run Locally (Two Terminals)

```bash
# Terminal 1 — Backend (http://localhost:3000)
cd backend
npm install
npm run dev

# Terminal 2 — Frontend (http://localhost:5173, proxies /api & /fleet-ws to :3000)
cd frontend
npm install
npm run dev
```
