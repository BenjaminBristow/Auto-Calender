# Offline Rota-to-Calendar AI App — Complete Project Plan

## 1. System Architecture & Core Design Philosophy

To ensure the app works **100% offline**, requires **zero API keys from end users**, runs within **mobile RAM limits (<1.2 GB)**, and adapts to any workplace timetable from **1–2 user-provided examples**, the system separates **vision reading**, **layout understanding**, and **application state** into three layers:

1. **Layer 1: Client-Side OCR (`Tesseract.js` or `onnxruntime-web` + RapidOCR)**
   - Runs directly on the user's phone or laptop CPU/WebAssembly.
   - Extracts raw text blocks along with bounding-box coordinates `(x, y)` so grid rows and columns remain spatially intact.
2. **Layer 2: Tiny Quantized LLM (`Qwen2.5-0.5B-Instruct`, 4-bit GGUF/ONNX, ~350 MB)**
   - Fine-tuned once on Google Colab (free T4 GPU) to take **1–2 saved calibration `(OCR_text, JSON)` pairs** + **new week's `OCR_text`** and output normalized shift JSON.
   - Downloaded once by the user on first launch and cached permanently in browser storage (`Cache API` / `IndexedDB`).
3. **Layer 3: Local Application Engine & People Registry (`IndexedDB`)**
   - Handles first-launch user identity (`is_me`), $O(1)$ UUID-keyed coworker & nickname resolution, coworker shift-overlap detection, custom workplace locations (e.g., `"The Bobbin"`), and native mobile `.ics` calendar export.

---

## 2. Repository & Project Folder Structure

Keeping the tiny LoRA adapter (`~15 MB`) in GitHub and the quantized mobile model (`~350 MB`) on Hugging Face Hub avoids GitHub's 100 MB file limit while keeping everything open and downloadable:

```text
rota-sync-offline/
├── README.md                        # Setup instructions & Hugging Face model links
├── ml-training/                     # Run once on Google Colab (Free T4 GPU)
│   ├── 1_extract_ocr_coords.py      # Converts rota images -> sorted [x, y] text strings
│   ├── 2_build_fewshot_dataset.py   # Pairs 1-2 reference examples + target OCR -> dataset.jsonl
│   ├── 3_train_and_export.ipynb     # Unsloth fine-tuning + 4-bit GGUF/ONNX export
│   └── lora-adapter/                # ~15 MB fine-tuned adapter committed straight to GitHub
│       ├── adapter_config.json
│       └── adapter_model.safetensors
├── app/                             # Mobile-first Progressive Web App (Vite + React/JS + Tailwind)
│   ├── public/
│   │   ├── manifest.json            # PWA manifest for "Add to Home Screen" (iOS/Android)
│   │   └── sw.js                    # Service Worker for full offline Airplane Mode support
│   ├── src/
│   │   ├── db/
│   │   │   └── store.js             # IndexedDB wrapper (profile, workplaces, people, shifts)
│   │   ├── ml/
│   │   │   ├── ocrEngine.js         # Client-side OCR + (x, y) row/column sorter
│   │   │   └── localLLM.js          # WebLLM / Transformers.js loader & few-shot prompt builder
│   │   ├── logic/
│   │   │   ├── peopleRegistry.js    # O(1) alias_lookup, fuzzy matching & UUID creation
│   │   │   ├── overlapEngine.js     # Midnight-safe shift overlap calculator
│   │   │   └── calendarExport.js    # .ics file generator + mobile navigator.share trigger
│   │   └── components/
│   │       ├── OnboardingWizard.jsx # Name setup, workplace location, 1-2 calibration uploads
│   │       ├── NameReviewModal.jsx  # "New Name Spotted" dropdown & nickname linker
│   │       ├── UpcomingShifts.jsx   # Personal shift cards + "Working with" badges
│   │       └── FullRotaView.jsx     # Complete workplace schedule for all staff
│   └── package.json
```

---

## 3. Complete Local Data Schema (`IndexedDB`)

All user state lives locally on the user's device. Using UUID keys for `people` prevents collisions when two coworkers share the same first name, while `alias_lookup` provides $O(1)$ hash-map resolution across every known nickname.

```json
{
  "app_meta": {
    "onboarded": true,
    "model_cached": true,
    "model_version": "qwen2.5-0.5b-rota-q4-v1"
  },
  "workplaces": {
    "wp_bobbin": {
      "id": "wp_bobbin",
      "location_label": "The Bobbin",
      "calibration_examples": [
        {
          "id": "cal_01",
          "ocr_prompt_text": "[y:40] Mon 14 | Tue 15\n[y:95] Ben | 17:00-23:30 | OFF",
          "verified_json": "{\"shifts\":[{\"raw_name\":\"Ben\",\"date\":\"2026-12-14\",\"start\":\"17:00\",\"end\":\"23:30\"}]}"
        }
      ],
      "alias_lookup": {
        "ben": "p_001",
        "ben b": "p_001",
        "benjamin": "p_001",
        "harry": "p_002",
        "hary": "p_002",
        "chloe": "p_003"
      }
    }
  },
  "people": {
    "p_001": {
      "person_id": "p_001",
      "display_name": "Ben",
      "is_me": true,
      "aliases": ["ben", "ben b", "benjamin"]
    },
    "p_002": {
      "person_id": "p_002",
      "display_name": "Harry",
      "is_me": false,
      "aliases": ["harry", "hary"]
    },
    "p_003": {
      "person_id": "p_003",
      "display_name": "Chloe",
      "is_me": false,
      "aliases": ["chloe"]
    }
  },
  "shifts": [
    {
      "shift_id": "sh_20261218_p001",
      "workplace_id": "wp_bobbin",
      "location": "The Bobbin",
      "person_id": "p_001",
      "date": "2026-12-18",
      "start_time": "17:00",
      "end_time": "23:30",
      "crosses_midnight": false
    },
    {
      "shift_id": "sh_20261218_p002",
      "workplace_id": "wp_bobbin",
      "location": "The Bobbin",
      "person_id": "p_002",
      "date": "2026-12-18",
      "start_time": "18:00",
      "end_time": "23:30",
      "crosses_midnight": false
    }
  ]
}
```

---

## 4. Core Algorithms & Logic Specifications

### A. OCR Coordinate Sorting (`ocrEngine.js`)
- Bucket OCR words by vertical `y`-coordinate (within a `~12px` tolerance) into rows, then sort left-to-right by `x`-coordinate:
  ```text
  [Row 1] Staff | Mon 14/12 | Tue 15/12 | Wed 16/12
  [Row 2] Ben | 17:00-23:30 | OFF | 18:00-01:00
  [Row 3] Harry | 18:00-23:30 | 12:00-18:00 | 19:00-01:00
  ```

### B. O(1) People & Alias Resolution (`peopleRegistry.js`)
1. Normalize `key = rawName.trim().toLowerCase()`.
2. Check `const personId = workplace.alias_lookup[key]`.
3. **If found:** Attach `personId` immediately.
4. **If `undefined`:** Queue `rawName` for the **New Name Spotted** UI modal:
   - Compute Levenshtein similarity between `key` and all existing `aliases` to pre-sort the dropdown (e.g., OCR `"Hary"` puts `"Harry"` at the top).
   - **Action A (Link Nickname):** Appends `key` to `people[selectedId].aliases` and sets `workplace.alias_lookup[key] = selectedId`.
   - **Action B (New Person):** Generates `p_<uuid>`, inserts into `people`, and maps `workplace.alias_lookup[key] = newId`.

### C. Midnight-Safe Overlap Engine (`overlapEngine.js`)
- Convert shift timestamps into absolute epoch minutes (`startEpoch`, `endEpoch`), adding `1440` minutes (`24h`) to `endEpoch` whenever `end_time < start_time`.
- Two shifts on the same workplace overlap if and only if:
  `shiftA.startEpoch < shiftB.endEpoch && shiftB.startEpoch < shiftA.endEpoch`
- Attach a `coworkers` list (`{ display_name, start_time, end_time }`) to each of the user's `is_me: true` shifts.

### D. Zero-Setup `.ics` Calendar Export (`calendarExport.js`)
- Filter `shifts` where `people[shift.person_id].is_me === true`.
- Format `DTSTART` and `DTEND` as `YYYYMMDDTHHMMSS` (advancing `DTEND` date by `+1 day` if `crosses_midnight === true`).
- Set `LOCATION:<location_label>` and `DESCRIPTION:Working with: ...`.
- Trigger `navigator.share({ files: [icsFile] })` on mobile or download `.ics` on desktop.

---

## 5. Step-by-Step Build & Training Roadmap

### Phase 1: App Skeleton, Registry & Calendar Engine (Weekend 1 — ~8–10 Hours)
- [ ] Scaffold PWA: `npm create vite@latest rota-sync-offline -- --template react` + Tailwind CSS + `vite-plugin-pwa`.
- [ ] Build `IndexedDB` store (`store.js`) for `workplaces`, `people`, `alias_lookup`, and `shifts`.
- [ ] Build **First-Launch Onboarding Wizard** (user name `is_me: true`, default workplace location, 1–2 calibration rota uploads).
- [ ] Build `NewNameReviewModal` (fuzzy-sorted dropdown to link nicknames + `+ Add New Person` button).
- [ ] Build **Upcoming Shifts** dashboard (personal shifts + coworker overlap badges + `"Add to Calendar"` button) and **Full Rota** view.
- [ ] Verify full flow end-to-end with a temporary mock/JSON parser before training the AI.

### Phase 2: Dataset & Tiny Model Fine-Tuning (Weekend 2 — ~6–8 Hours)
- [ ] Collect 30–50 varied rota photos/screenshots (vertical, horizontal, colour-coded, 24h vs. AM/PM).
- [ ] Run `1_extract_ocr_coords.py` to turn all images into sorted `[Row N]` coordinate prompt strings.
- [ ] Format `dataset.jsonl` with few-shot pairs (`1–2 reference (OCR, JSON)` examples + target `OCR` -> ground-truth `JSON`).
- [ ] Fine-tune `unsloth/Qwen2.5-0.5B-Instruct` in 4-bit on free Google Colab (T4 GPU, `r=16`, `60–100` steps).
- [ ] Commit the `~15 MB` LoRA adapter to `ml-training/lora-adapter/` on GitHub.
- [ ] Export the merged 4-bit quantized model (`~350 MB` GGUF/ONNX) and upload to Hugging Face Hub.

### Phase 3: On-Device Inference & Mobile Deployment (Weekend 3 — ~6–10 Hours)
- [ ] Integrate client-side OCR (`Tesseract.js` or `onnxruntime-web` + RapidOCR) in `ocrEngine.js`.
- [ ] Integrate `WebLLM` or `Transformers.js` in `localLLM.js` with first-launch download progress bar and `Cache API` offline storage.
- [ ] Wire few-shot context injection (prepending saved `calibration_examples` before every new rota's OCR string).
- [ ] Test edge cases: overnight shifts crossing midnight (`18:00–01:00`), crooked phone camera photos, and multi-job setups.
- [ ] Deploy static site to Cloudflare Pages or GitHub Pages and verify *"Add to Home Screen"* offline mode on iOS and Android.
