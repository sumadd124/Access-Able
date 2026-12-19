# AccessAble

An accessibility and safety map of public places powered by real photo analysis using the Gemini API (`gemini-2.5-flash` with Structured JSON Output), packaged in a single Cloud Run–ready Docker container.

## Stack
- **Backend:** FastAPI + Uvicorn + SQLite + `google-genai` SDK + Pillow & OpenCV (`opencv-python-headless` for EXIF stripping and best-effort face blurring)
- **Frontend:** React + TypeScript + Vite + Tailwind CSS + Leaflet (OpenStreetMap)
- **Container:** Multi-stage `Dockerfile` serving `/api/*` and the built React `dist/` bundle on `$PORT` (default `8080`)

## Local Development

1. **Configure your Gemini API key:**
   ```bash
   cp .env.example .env
   # Edit .env and paste your GEMINI_API_KEY
   ```

2. **Install & run the backend:**
   ```bash
   python -m venv .venv
   # Windows: .venv\Scripts\activate  |  macOS/Linux: source .venv/bin/activate
   pip install -r requirements.txt
   uvicorn backend.main:app --reload --port 8080
   ```

3. **Install & run the frontend (in a second terminal):**
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
   Open `http://localhost:5173`. API requests to `/api/*` are proxied to `http://127.0.0.1:8080`.

## Run Locally with Docker

```bash
docker build -t accessable .
docker run --rm -p 8080:8080 -e GEMINI_API_KEY="your_api_key_here" accessable
```
Open `http://localhost:8080` and verify health at `http://localhost:8080/api/health`.

## Deploy to Google Cloud Run

```bash
gcloud run deploy accessable \
  --source . \
  --region asia-south1 \
  --allow-unauthenticated \
  --set-env-vars GEMINI_API_KEY=your_api_key_here
```

## API Endpoints
- `GET /api/health` — Health check (`{"status": "ok"}`)
- `GET /api/places` — List all mapped places (pre-seeded with 4 Pune locations on first run)
- `POST /api/analyze` — Analyze an uploaded photo (`file`, `name`, `time_of_day`, `lat`, `lng`) with Gemini and save the pin (returns `503` if `GEMINI_API_KEY` is not configured)
- `POST /api/analyze-place` — Look up a place by name via Google Places API (New) (`GOOGLE_MAPS_API_KEY`) and analyze its accessibility/safety with Gemini without requiring a photo upload
- `POST /api/places/{id}/verify` — Increment `confirm` or `dispute` community verification counts
