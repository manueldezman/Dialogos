# Dialogos

Dialogos is an Android app that turns PDF documents into Markdown and narrated audio. It uses a cloned voice from a laptop-hosted Pocket TTS server during document preparation. After preparation, narration plays from files stored on the phone.

This repository is at batch 1 of the MVP. It contains the app shell, four main screens, local preferences, and the first-launch introduction. PDF import, audio preparation, word highlighting, playback controls, and Deepgram conversations arrive in later batches.

## Current screens

The app has these screens:

- Library: Home screen for imported documents and preparation status.
- Reader: Reading view for rendered Markdown, the table of contents, and playback.
- Preparation: Progress view for Markdown extraction, audio generation, and timestamps.
- Settings: Local preferences for narration speed, narration voice, conversation voice, and the laptop TTS server address.

## Requirements

- Node.js 22.13 or newer
- npm 10 or newer
- Expo Go on an Android phone
- The phone and the development computer on the same network

## Setup

1. Run `npm install` in this directory.
2. Run `npm start` to start the Expo development server.
3. Scan the QR code with Expo Go on the Android phone.

## Scripts

- `npm start`: Starts the Expo development server.
- `npm run android`: Starts the app on a connected Android device or emulator.
- `npm run typecheck`: Runs TypeScript checks.
- `npm run lint`: Runs ESLint.

## Batch plan

1. Foundation: Repository, Expo app shell, four screens, local preferences, and first-launch introduction.
2. PDF to Markdown and Library: PDF import, text and OCR extraction, Markdown storage, and document management.
3. Audio preparation with Pocket TTS: Server connection, paragraph audio generation, local WAV storage, and resume recovery.
4. Word timestamps and synchronized narration: Deepgram pre-recorded transcription, word matching, highlighting, speed control, and automatic scrolling.
5. Reader and playback controls: Table of contents, section navigation, progress restore, background playback, and lock-screen controls.
6. Voice conversation: Deepgram Voice Agent, microphone toggle, local passage retrieval, context function calling, and spoken continuation.
7. Hardening: Error states, storage checks, privacy notices, and a full regression pass.

## Storage and privacy

Preferences stay in local AsyncStorage on the phone. Dialogos does not require an account or a sign-in. Later batches will keep document content, generated audio, word timestamps, and reading progress in the private storage of the app.

## MVP boundary

The laptop-hosted Pocket TTS server is an MVP arrangement only. The production TTS hosting architecture is not selected yet.
