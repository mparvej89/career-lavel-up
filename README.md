# Career Level Up ⚡
> **Turn your journey into a level-up story.**

Career Level Up is a production-ready MVP that transforms career/life development journeys into editorial, high-resolution RPG progression cards (1080×1920 PNG) optimized for vertical social media sharing across LinkedIn, Facebook, Instagram, X, and WhatsApp.

---

## 🚀 Key Features

- **Multi-Persona Progression**: Built for **Students, Freshers, Professionals, Job Switchers, Freelancers, Founders, and Creators** (not limited to employment history).
- **Mobile Number Identity (No Login/Passwords)**:
  - Mobile number acts as the unique journey resume key without friction.
  - Hashed deterministically via SHA-256 (`mobileHash`) on the backend—raw mobile numbers are **never exposed publicly**, in card URLs, or in card images.
  - Indian 10-digit mobile number validation with `+91` selector.
- **Draft Autosave & Resume Journey**:
  - Remembers partial and incomplete milestones across browser sessions.
  - Returning users can easily click **Continue Journey** to pick up where they left off or **Start Over**.
- **5-Stage Level-Up Wizard**:
  - **Stage 0 (Mobile Number)**: Identify or resume your journey.
  - **Stage 1 (About You)**: Name, Persona selector, and optional Headline.
  - **Stage 2 (Journey Milestones)**: 1 to 20 milestones with 1-click suggestions, categories, and descriptions. Supports multiple milestones under the same organization without grouping.
  - **Stage 3 (Abilities Unlocked)**: 3 to 15 user-provided skills and tools with interactive tag input.
  - **Stage 4 (Review & Forge)**: Full summary preview before generating.
- **Serverless Card Renderer (Firebase Functions + Puppeteer)**:
  - Generates crisp 1080×1920 PNG cards using headless serverless Chromium.
  - Dynamic density scaling (Single-entry hero mode, low, medium, and high density).
- **Public Shareable Card (`/card/:cardId`)**:
  - Unique opaque public permalink without exposing user identities.
  - Native Web Share API integration + automatic clipboard copy fallback.
  - Single-session protected view counter and share counter.
  - Viral **Create Your Own** CTA.

---

## 🛠️ Tech Stack

- **Frontend**: Ionic 9 + Angular 22 (Standalone Components, Reactive Forms, TypeScript)
- **Styling**: Cyber RPG Dark Design System (Vanilla CSS / SCSS tokens, Inter & Outfit Google Fonts)
- **Backend**: Firebase Cloud Functions Gen 2 (Node.js, Puppeteer Core + Chromium)
- **Database**: Cloud Firestore
- **Storage**: Firebase Cloud Storage (`cards/{cardId}.png`)
- **Hosting**: Firebase Hosting (SPA Rewrites)

---

## 📦 Project Structure

```text
career-level-up/
├── src/
│   ├── app/
│   │   ├── models/
│   │   │   ├── career-profile.ts      # CareerProfile interface & UserType
│   │   │   ├── career-card.ts         # CareerCard interface
│   │   │   ├── milestone.ts           # CareerMilestone interface
│   │   │   └── card.ts                # Re-exports & compatibility aliases
│   │   ├── services/
│   │   │   ├── profile.service.ts     # Mobile lookup, draft autosave, reset
│   │   │   └── card.service.ts        # Firestore CRUD, view/share counters, generation
│   │   ├── pages/
│   │   │   ├── home/                  # Landing page with hero & live preview
│   │   │   ├── create/                # 5-step reactive form wizard
│   │   │   └── card/                  # Public card display & sharing
│   │   ├── app.routes.ts              # Route definitions
│   │   └── app.component.ts           # Root Ionic component
│   ├── environments/
│   │   ├── environment.ts             # Dev Firebase configuration
│   │   └── environment.prod.ts        # Production configuration
│   └── global.scss                    # Global typography & utilities
├── functions/
│   ├── src/
│   │   ├── index.ts                   # Cloud Function HTTP endpoints
│   │   ├── profile.ts                 # Profile lookup, draft saving & reset
│   │   ├── generateCard.ts            # Puppeteer screenshot & Storage upload
│   │   ├── utils/
│   │   │   └── hashMobile.ts          # Mobile normalizer & SHA-256 hashing
│   │   └── templates/
│   │       ├── career-card.html       # 1080x1920 HTML card template
│   │       └── career-card.css        # High-res RPG stylesheet
│   └── package.json
├── firebase.json                      # Hosting rewrites & Functions config
├── firestore.rules                    # Firestore security rules
├── storage.rules                      # Storage security rules
└── package.json
```

---

## ⚙️ Firebase Setup & Deployment

### 1. Install Dependencies
```bash
# Frontend
npm install

# Cloud Functions
cd functions && npm install && cd ..
```

### 2. Run Locally
```bash
# Start Ionic dev server
ionic serve
```

### 3. Build & Deploy Everything
```bash
# Build functions & frontend
cd functions && npm run build && cd ..
npm run build

# Deploy to Firebase
firebase deploy
```
