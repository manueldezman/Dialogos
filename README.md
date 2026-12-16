# Dialogos

Dialogos is an Android app that reads PDF documents and narrates them in a cloned voice. The Reader shows the original PDF, so the page layout, numbers, and symbols stay exactly as the document looks. Dialogos also extracts the text into Markdown for narration, search, and word synchronization. It uses a cloned voice from a laptop-hosted Pocket TTS server during document preparation. After preparation, narration plays from files stored on the phone.

Batches 1 and 2 of the MVP are complete. The app has its main screens, local preferences, PDF import, text-based and scanned PDF extraction, Markdown conversion for narration, a local document library, and an on-device PDF reader. Audio preparation, word highlighting, playback controls, and Deepgram conversations arrive in later batches.

## Current screens

The app has these screens:

- Library: Home screen for document import, search, status, storage use, and deletion.
- Reader: PDF view of an imported document, rendered on the phone.
- Preparation: Progress view for Markdown extraction, retry for failed extraction, and placeholders for later preparation stages.
- Settings: Local preferences for narration speed, narration voice, conversation voice, and the laptop TTS server address.

## Requirements

- Node.js 22.13 or newer
- npm 10 or newer
- Expo Go on an Android phone
- The phone and the development computer on the same network
- An internet connection during PDF extraction

## Setup

1. Run `npm install` in this directory.
2. Run `npm start` to start the Expo development server.
3. Scan the QR code with Expo Go on the Android phone.

## Scripts

- `npm start`: Starts the Expo development server.
- `npm run android`: Starts the app on a connected Android device or emulator.
- `npm run typecheck`: Runs TypeScript checks.
- `npm run lint`: Runs ESLint.

## PDF extraction

Dialogos supports text-based PDFs and scanned PDFs. It uses PDF.js for embedded text and Tesseract.js for OCR on pages that have little or no embedded text.

The extraction tools load from public CDNs in a hidden WebView. The PDF file stays on the phone and does not upload to a server. The first extraction needs an internet connection so the phone can load PDF.js, Tesseract.js, and the English OCR data.

After extraction, Dialogos converts headings, paragraphs, and lists into Markdown. Dialogos saves the Markdown, confirms the file can be read back, and updates the document status. The source PDF stays in app storage because the Reader shows it. If extraction or Markdown saving fails, the source PDF is already kept, so you can retry.

The Reader renders the PDF with PDF.js inside a WebView. PDF.js is bundled with the app as a local asset, so reading a PDF does not need an internet connection. The extraction step still loads PDF.js and Tesseract.js from public CDNs.

## Android keyboard behavior

Dialogos dismisses the keyboard before it opens the Android PDF picker. Some Android devices keep the app window at the keyboard height after the keyboard closes. Dialogos resets the keyboard spacing after the keyboard closes. Dialogos also checks the window height at launch, on resume, and after the keyboard closes. If the window is shorter than the screen, Dialogos asks Android to measure the window again.

## Local storage

Document metadata stays in AsyncStorage under `@dialogos/documents`. Document files stay in the private app storage under `dialogos/documents/<document id>/`.

- `source.pdf` stores the original PDF for the Reader.
- `document.md` stores the extracted Markdown used for narration, search, and synchronization.

The Library shows the storage used by each document and the total storage used by the app. Deleting a document removes its folder and its metadata.

## Batch plan

1. Foundation: Repository, Expo app shell, four screens, local preferences, and first-launch introduction. Complete.
2. PDF to Markdown and Library: PDF import, text and OCR extraction, Markdown storage, document search, storage use, deletion, and PDF reading. Complete.
3. Audio preparation with Pocket TTS: Server connection, paragraph audio generation, local WAV storage, and resume recovery.
4. Word timestamps and synchronized narration: Deepgram pre-recorded transcription, word matching, highlighting, speed control, and automatic scrolling.
5. Reader and playback controls: Table of contents, section navigation, progress restore, background playback, and lock-screen controls.
6. Voice conversation: Deepgram Voice Agent, microphone toggle, local passage retrieval, context function calling, and spoken continuation.
7. Hardening: Error states, storage checks, privacy notices, and a full regression pass.

## Privacy

Dialogos does not require an account or a sign-in. Preferences and document metadata stay in local AsyncStorage on the phone. PDF content and Markdown stay in the private storage of the app. Later batches send paragraph text to the laptop TTS server for audio generation, audio to Deepgram for word-level timestamps, and relevant document passages to Deepgram during voice conversations.

## MVP boundary

The laptop-hosted Pocket TTS server is an MVP arrangement only. The production TTS hosting architecture is not selected yet.
