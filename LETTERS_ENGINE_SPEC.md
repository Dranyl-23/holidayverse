# HolidayVerse 2026 — *Letters You Needed* Engine Specification

**Status:** Implemented (Phase 4 — Centerpiece Complete)  
**Frontend Modules:** [letterStateMachine.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/features/letters/letterStateMachine.ts), [LetterHouseScene.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/world/scenes/LetterHouseScene.ts), [LetterReaderOverlay.vue](file:///d:/Coding%20Files/HolidayVerse/frontend/src/features/letters/LetterReaderOverlay.vue), [LetterShareView.vue](file:///d:/Coding%20Files/HolidayVerse/frontend/src/features/letters/LetterShareView.vue), [localSavedLetters.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/features/letters/localSavedLetters.ts), [lettersService.ts](file:///d:/Coding%20Files/HolidayVerse/frontend/src/services/lettersService.ts)  
**Backend Modules:** [LetterSelectionService.php](file:///d:/Coding%20Files/HolidayVerse/backend/app/Services/LetterSelectionService.php), [LetterController.php](file:///d:/Coding%20Files/HolidayVerse/backend/app/Http/Controllers/Api/V1/LetterController.php), [LettersSeeder.php](file:///d:/Coding%20Files/HolidayVerse/backend/database/seeders/LettersSeeder.php)

---

## 1. Curated Editorial Categories

All 8 mandatory categories are stored in `letter_categories` and seeded with 24 sincere, reviewed letters (`status = 'published'`, 3 per category):
1. `for-the-tired` — *For the Tired*
2. `for-the-lonely` — *For the Lonely*
3. `for-the-dreamers` — *For the Dreamers*
4. `for-the-overthinkers` — *For the Overthinkers*
5. `for-the-strong-ones` — *For the Strong Ones*
6. `new-beginnings` — *New Beginnings*
7. `christmas-greetings` — *Christmas Greetings*
8. `love-and-appreciation` — *Love and Appreciation*

No runtime generation of emotional or psychological claims is permitted. Admin editorial publishing (`draft → in_review → published → archived`) expands in Phase 6.

---

## 2. Server-Authoritative Selection Rules

`LetterSelectionService::selectRandom()` enforces eligibility exclusively on the server:
1. Only `status = 'published'` AND `published_at <= NOW()` inside an active category are eligible.
2. Honors optional `category` slug and sanitized `exclude[]` (up to 50 Crockford Base32 ULIDs).
3. **Cycle Reset Fallback:** If every published letter in the requested category has already been seen, retries that category excluding only the single most recently viewed letter (`exclude[0]`), returning `meta.selection_note = 'cycle_reset'`.
4. **Empty Category Fallback:** If a category currently has zero published letters, falls back across all published letters and returns `meta.fallback = 'any_category'`.
5. **Empty Catalog State:** If zero published letters exist globally, returns `data: null` with `meta.selection_note = 'empty_catalog'`.

---

## 3. Eight-State Finite State Machine & 3D→2D Handoff

`IDLE → SELECTED → OPENING → REVEALING → READING → ACTIONS → CLOSING → IDLE`

- **3D Immersion:** Approaching The Letter House in the plaza enters `LetterHouseScene` (disposing plaza GPU resources). Approaching the candlelit letter desk frames the desk and triggers `OPEN_EXPERIENCE`.
- **Envelope Unseal (`OPENING`):** `LetterHouseScene.playEnvelopeOpenAnimation()` animates the vermilion wax seal lifting, envelope flap opening, and parchment sliding upward via GSAP (instant gentle pose when `prefers-reduced-motion` is enabled).
- **Accessible 2D Overlay (`REVEALING → READING → ACTIONS`):** Long letter prose is rendered strictly in a high-contrast warm-cream HTML `<dialog>` (`#F8F5F1` paper, `#1A1A1A` ink, `Instrument Serif` title, `DM Sans` body)—never onto 3D textures. Supports calm progressive paragraph reveal, instant **"Read full letter now"**, and immediate full reveal under Reduced Motion.
- **Privacy-Safe Actions:** Save locally (`localStorage`, explicitly labeled device-only), Copy, Share public URL (`/letters/{publicId}` returning ONLY that published letter and `404` for drafts/archived), Read Another, and Close (`Esc`) restoring camera and player controls unconditionally.
