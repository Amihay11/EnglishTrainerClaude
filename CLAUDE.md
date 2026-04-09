# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Single-file English C1-level learning web app (`english_c1_v9.html`) — a Duolingo-style mobile-first PWA. No build system, no dependencies, no server. Open directly in a browser.

## Architecture

Everything lives in one HTML file (~970 lines): inline CSS (`<style>`), HTML structure, and a `<script>` block containing all logic.

### Data Layer
- **Lesson content**: Hardcoded in `const U` (array of units), each with lessons (`ls`) containing vocabulary words (`w`), multiple-choice questions (`mc`), and fill-in exercises (`fi`).
- **Reading passages**: `const UNSEENS` — articles with comprehension questions.
- **Writing prompts**: `const WRITE_PROMPTS` — structured prompts with required phrases.
- **State persistence**: All user data stored in `localStorage` under keys prefixed with `ec1v8`. The `LS` object holds the active profile's state; `sLS()` saves it.
- **Multi-profile**: `profiles` array and `activeId` manage multiple user profiles.

### Screen System
Screens are `<div class="sc">` elements toggled via `sw(id)` (adds/removes `.on` class). Screens: `scProf` (profile select), `scHome` (main path), `scLesson` (exercise engine), `scGameOver`, `scLibrary`, `scFlash` (flashcards), `scPractice`, `scUnseen` (reading), `scWrite`/`scWriteEx` (writing lab), `scChat` (AI conversation), `scReport` (AI progress report), `scMore` (settings/stats).

### Lesson Engine
- `getSteps(i)` builds an exercise sequence from toggleable types: intro, listen, mcq, fill, dictation, sentence-builder, speak, match.
- `renderStep()` dispatches to renderer functions (`rIntro`, `rMcq`, `rFill`, `rSpeak`, etc.).
- `advance()` handles progression, XP awards, star ratings (1-3 based on hearts remaining), and completion.
- Hearts system: configurable max hearts (`LS.maxHearts`), game over at 0.

### AI Integration
- Uses **Google Gemini API** (`callGemini()`) with automatic model fallback through `GEMINI_MODELS` list.
- API key stored in `LS.gemKey`, tested via `testGeminiKey()`.
- AI features: chat conversation (teacher-led with corrections), writing review, progress reports, dynamic question generation (`genAIQuestion()`).

### Key Globals
- `ALL` — flat array of all lessons; `PATH` — ordered sequence of lessons + review nodes for the path view.
- `LS` — current profile's localStorage data (xp, streak, lesson completion `lc`, mastery, weak words, settings).
- `curIdx`, `curStep`, `hearts`, `mistakes` — active lesson state.
- `SFX` — sound effects manager (referenced but defined in minified form).

### Browser APIs Used
- `SpeechRecognition` / `webkitSpeechRecognition` for speaking exercises.
- `SpeechSynthesis` for TTS (`speak()` function).
- `navigator.mediaDevices.getUserMedia` for mic permission check.

## Development Notes

- To test: open `english_c1_v9.html` in a browser. AI features require a Gemini API key (set in More > Settings).
- Speech recognition requires HTTPS or localhost in most browsers.
- The app is mobile-first (max-width 480px) with touch-optimized interactions.
- Variable names are heavily abbreviated (`LS` = local storage data, `lc` = lesson completion, `rc` = review completion, `gd` = get done status, `sw` = switch screen, `mk` = make element).
