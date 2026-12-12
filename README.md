# HealthTrack — Patient Symptom Tracker

HealthTrack is a full-stack web application that enables patients to log and track their symptoms over time and visualize 30-day severity trends for healthcare providers.

## Features

- **Symptom Data Model (SQLite)**: Stores `patient_id`, `symptom_description`, `severity` (1–10), and ISO `timestamp`, indexed by `(patient_id, timestamp)`.
- **Validated REST API (Express)**:
  - `POST /api/symptoms` — Validates non-empty `patientId`, non-empty `symptomDescription`, integer `severity` in `1..10`, and optional `timestamp`.
  - `GET /api/symptoms/:patientId` — Returns all symptom logs for a patient sorted in ascending order by `timestamp`.
  - `GET /api/symptoms/:patientId/trends?days=30` — Returns daily average severity over the last 30 days.
- **Patient Web Interface**:
  - Symptom entry form with severity slider (1–10) and optional timestamp.
  - Chronological symptom history table (latest entries at the bottom).
  - Client-side and server-side error handling with clear feedback banners.
  - 30-day average severity line chart rendered on HTML5 Canvas.

## Prerequisites

- **Node.js 22+** (uses built-in `node:sqlite` and `node:test`; tested on Node.js v24.11.1)

## Setup & Run

```bash
# 1. Install dependencies
npm install

# 2. Start the server (http://localhost:3000)
npm start
```

## Run Tests

```bash
npm test
```

## Key Design Decisions

1. **Built-in `node:sqlite` (`DatabaseSync`)**: Eliminates native C++ addon compilation issues across platforms while providing a real relational SQLite database with `CHECK` constraints and indexes.
2. **Zero-dependency Canvas Line Chart**: Renders the 30-day average severity trend directly on `<canvas>` so the UI works reliably offline without external CDN dependencies.
3. **Chronological Ascending Order**: Both the API (`ORDER BY datetime(timestamp) ASC, id ASC`) and UI table display oldest entries first and latest entries at the bottom, matching the specification.
