# AccessAble · Pune

> Real-world accessibility and women's safety checks for public places — by day and by night.

**Live Demo:** [https://access-able-394244793529.asia-south1.run.app](https://access-able-394244793529.asia-south1.run.app)

---

## Why AccessAble?

Most map apps give you a single rating or outdated pins—they don't tell you if a ramp is actually clear, or if a street feels lit and safe at 10 PM. **AccessAble** replaces vague numeric scores with plain-English **Available / Missing** checklists backed by live photos and Google Maps data.

## Key Features

- **Day Check | Night Check:** Toggle side-by-side accessibility and safety checklists for every location, separating daytime step-free access from nighttime lighting and crowd visibility.
- **Plain-English Evidence:** Powered by `gemini-3.5-flash-lite` with structured JSON output—listing exactly what is *Available*, what is *Missing*, and a concise summary.
- **Search or Pick from Map:** Search any Pune location via Google Places API (New), or drop a pin anywhere on the Leaflet map to reverse-geocode and run an instant check—with or without uploading a photo.
- **Privacy Before Storage:** Uploaded photos automatically have EXIF metadata stripped and faces blurred on the backend before being saved.
- **Interactive Slideshow & Community Checks:** Click any location photo to open the full-screen lightbox, view step-free directions links, and let anyone confirm or report changes on the ground.
- **Editorial Landing Experience:** Minimalist cream (`#F7F5EE`) and forest green (`#143629`) UI featuring an Apple-inspired `IrisScroll` hero section.

## Tech Stack

- **Frontend:** React, TypeScript, Vite, Tailwind CSS, Leaflet + OpenStreetMap
- **Backend:** FastAPI (serves both API endpoints and static frontend build), SQLite
- **AI & Maps:** Google Gemini API (`gemini-3.5-flash-lite`), Google Maps Places API (New) & Geocoding
- **Deployment:** Docker, Google Cloud Build, Google Cloud Run (`asia-south1`)

## Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/sumadd124/Access-Able.git](https://github.com/sumadd124/Access-Able.git)
cd Access-Able
