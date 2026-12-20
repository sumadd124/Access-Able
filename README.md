# AccessAble · Pune

> Real-world accessibility and women's safety checks for public places — by day and by night.

**Live Demo:** https://access-able-1053122647340.asia-south1.run.app/ 

---

## The Problem

A single star rating doesn't tell you if a ramp is actually unobstructed, if a restroom is step-free, or if a street feels well-lit and safe at 10 PM. Women and people with mobility needs are forced to rely on guesswork, outdated pins, or scattered reviews before stepping out.

## Our Solution

**AccessAble** replaces vague numeric scores with plain-English **Available / Missing** checklists backed by live photos, Google Maps place data, and dual **Day Check | Night Check** views.

- **Structured Evidence Over Scores:** Powered by `gemini-3.5-flash-lite` with structured JSON output—listing exactly what is *Available*, what is *Missing*, and a crisp plain-English summary.
- **Day Check | Night Check:** Side-by-side tabs separate daytime step-free access from nighttime lighting, visibility, and safety conditions.
- **Search or Pick Anywhere on the Map:** Search any destination via Google Places API (New), or drop a pin anywhere on the Leaflet map to reverse-geocode and run an instant check—with or without uploading a photo.
- **Privacy Before Storage:** Every uploaded photo has EXIF metadata stripped and faces automatically blurred on the backend before being saved.
- **Interactive Lightbox & Step-Free Directions:** Click any photo to open a full-screen slideshow and jump straight to step-free directions.
- **Editorial Civic-Tech UI:** Minimalist warm cream (`#F7F5EE`) and forest green (`#143629`) design featuring a custom scroll-driven `IrisScroll` landing experience.

## Architecture & Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS, Leaflet + OpenStreetMap |
| **Backend** | FastAPI (serves REST API + built static frontend), SQLite |
| **AI & Vision** | Google Gemini API (`gemini-3.5-flash-lite`, structured JSON output) |
| **Maps & Geo** | Google Maps Places API (New) & Geocoding API (with OSM Nominatim fallback) |
| **Privacy Pipeline** | Backend EXIF stripping + best-effort automatic face blurring |
| **Deployment** | Docker, Google Cloud Build, Google Cloud Run (`asia-south1`) |

## System Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│                           CLIENT (Browser)                              │
│  React + TypeScript + Vite + Tailwind CSS + Leaflet / OpenStreetMap     │
│  • IrisScroll landing page       • Day Check | Night Check tabs         │
│  • Places search / Click-on-map  • Slideshow lightbox & directions      │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ HTTPS (REST API + static bundle)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     BACKEND (Google Cloud Run)                          │
│                  FastAPI (Docker container, port 8080)                  │
│  • Serves API endpoints & compiled frontend build                       │
│  • Privacy pipeline: EXIF stripping + best-effort face blurring         │
└──────────┬────────────────────────┼────────────────────────┬────────────┘
           │                        │                        │
           ▼                        ▼                        ▼
┌─────────────────────┐  ┌─────────────────────┐  ┌─────────────────────┐
│   Google Maps API   │  │  Google Gemini API  │  │       SQLite        │
│ • Places API (New)  │  │ gemini-3.5-flash-   │  │ • Places & reports  │
│ • Geocoding API     │  │ lite (structured    │  │ • Day/Night checks  │
│   (OSM Nominatim    │  │ JSON: Available /   │  │ • Sanitized photo   │
│    fallback)        │  │ Missing / Summary)  │  │   references        │
└─────────────────────┘  └─────────────────────┘  └─────────────────────┘

## Quick Start (Local Setup)

### 1. Clone the repository
```bash
git clone [https://github.com/sumadd124/Acceass-Able.git](https://github.com/sumadd124/Acceass-Able.git)
cd Acceass-Able
