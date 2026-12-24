# Letters You Needed — Engineering Reference

## Product standard

The experience should feel sincere, warm, and respectful. Messages are curated editorial content, not improvised psychological advice.

## Content fields

- id
- category_id
- title
- body
- attribution (optional)
- tags
- status
- published_at
- created_at
- updated_at

## Selection rules

Only published and eligible messages can be selected. Support category filtering, recent-view exclusion, fallback behavior, and a defined empty-state response. Avoid immediate repeats without making selection impossible when a category has few messages.

## State machine

IDLE → SELECTED → OPENING → REVEALING → READING → ACTIONS → CLOSING → IDLE

Every state transition must be explicit. Provide cancellation and error recovery. Do not leave player controls permanently locked after an animation or network error.

## Presentation

The envelope animation may use Three.js/GSAP, but the actual letter text should be a responsive HTML overlay for readability and accessibility. Support reduced motion and immediate full-text display.

## Anonymous visitor behavior

Local favorites can be stored locally. Do not imply local favorites are synchronized across devices. A share URL should expose only an intended public letter and must not reveal visitor history or private data.

## Editorial review

Create a review workflow for grammar, tone, inclusivity, duplication, and potentially harmful or overly presumptive language.
