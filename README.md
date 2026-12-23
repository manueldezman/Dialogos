# Dialogos

**A voice AI learning companion for Android.** Read, listen, and talk to your books.

Dialogos turns PDFs, EPUBs, HTML pages, plain text, and audiobooks into an interactive study space. Listen to a document narrated in a cloned voice, follow along with word-level highlights, and talk to the book by voice whenever a question comes up. Ask about the current paragraph or the whole document, get a spoken answer grounded in the text, save the passages that matter, and continue listening without breaking focus.

The loop is active learning: **listen → pause → ask → explore → save → continue**.

## Why Dialogos

- **Voice AI for interactive learning.** A live voice agent knows the document title, current section, current paragraph, and reading position. It can search the full document on the phone and answer aloud. Ask a question mid-sentence, hear the answer while still looking at the page, then say “continue reading” to resume narration.
- **Cloned-voice narration.** Text is narrated by a cloned voice from a laptop-hosted Pocket TTS server. Paragraph audio is saved on the phone so playback continues offline after preparation.
- **Learn by asking, not just scrolling.** Select a passage to get a written explanation or start a voice conversation about it. Follow up on anything that is unclear; the agent stays anchored to what you are reading or hearing.
- **One reader for every format.** PDF, EPUB, HTML, and TXT share one reading surface with the original PDF or EPUB styling where available, chapter navigation, and Listen controls. Audiobooks can use an attached ebook as companion text with aligned word highlighting.
- **Notes that connect books.** Save quotes into named note collections. A note can hold up to about ten passages from different books, with source links and your own comments, so separate readings build one evolving body of knowledge.
- **Local-first by design.** No account or sign-in. Documents, extracted text, prepared audio, transcripts, notes, and progress stay on the phone. Only the specific requests you configure go to the laptop TTS server, Deepgram, or your Explain endpoint.

## Screens

The bottom tabs are **Library, Reader, Player, Notes**:

- **Library**: Import PDF, EPUB, HTML, TXT, and audiobook files; search documents; see preparation status and storage; open Settings.
- **Reader**: Read the original PDF or the styled EPUB/HTML/text view, with page turns, chapter contents, and Listen. Select text for Explain, Ask, Save, Copy quote, and Share quote; the movable mic orb asks about the open page or selected passage.
- **Player**: Play prepared narration or original audiobook audio with synced lyrics, waveform, chapter navigation, speed control, progress restore, lock-screen controls, and the movable mic orb for voice questions.
- **Notes**: Named note collections holding quotes from different books, with source links and personal comments.

**Settings** opens from the Library top bar. It holds local preferences: theme (System, Light, Dark), narration speed, voices, the laptop TTS server address, and the Deepgram and Explain API keys. Preparation is not a tab; open it from the Library. It shows text extraction, audio generation, and word matching progress, with retry and resume for failed work.

## How it works

1. **Import** a PDF, EPUB, HTML, TXT, M4A, or M4B file from the Library.
2. **Extract or transcribe** the text: PDF.js and OCR for PDFs, EPUB parsing and original styling for EPUBs, heading detection for HTML/TXT, and Deepgram transcription for audiobooks.
3. **Prepare narration** paragraph by paragraph with Pocket TTS and align word timestamps with Deepgram, or use the audiobook's original audio with a companion transcript.
4. **Read and listen** in the Reader or Player with synchronized highlighting, chapters, progress restore, and lock-screen controls.
5. **Ask and explore** by voice or with Explain, then save useful passages to Notes and continue reading.

## Requirements

- Node.js 22.13 or newer
- npm 10 or newer
- Expo Go on an Android phone
- The phone and the development computer on the same network
- An internet connection during PDF extraction
- A Pocket TTS server on your laptop for audio preparation
- A Deepgram API key for word timestamps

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

## EPUB import

Dialogos imports EPUB files from the Library. It unzips the EPUB into the document folder, reads the package file for the title, chapter order, and stylesheets, and builds a styled reader page. The Reader shows the EPUB with its own CSS, fonts, and images. The same chapters are converted to Markdown for narration.

## Audiobooks

Dialogos imports M4A and M4B audiobooks. It parses the MP4 atoms on the phone to read the chapter markers, from the `chpl` box or the QuickTime chapter text track. The Player shows the chapters, jumps between them, and restores your position.

You can transcribe an audiobook with Deepgram from the Player. The transcript is saved as `transcript.json` and drives a rolling word highlight during playback. You can also attach an existing ebook to an audiobook as its companion.

## Audio preparation

Dialogos prepares audio after text extraction. It splits the Markdown into paragraphs and sends each paragraph to the Pocket TTS server at the address in Settings, using `POST /tts` with the `text` form field.

- Each paragraph becomes one WAV file.
- A saved paragraph is never generated again. If preparation stops, Resume continues from the first missing paragraph.
- If the server is unreachable, preparation stops with an error and the saved audio stays on the phone.
- Use default in Settings to speak with the voice that the server loads, for example with `--default-voice`.

The server must listen on the local network for the phone to reach it, for example with `pocket-tts serve --host 0.0.0.0 --default-voice my-voice.safetensors`. If a newer `tokenizers` release breaks the server, pin it with `uvx --with "tokenizers<1" pocket-tts serve ...`.

## Word timestamps

After audio preparation, Dialogos sends each paragraph WAV to Deepgram's pre-recorded Speech-to-Text API. It matches the recognized words to the words of the original paragraph with a sequence alignment, keeps the original text, and saves the start and end time of each word in the paragraph JSON file.

The Player tab lists documents with complete narration. Select one to play a paragraph and see the current word highlighted. Enter your Deepgram API key in Settings. The key stays on the phone.

## Playback

The Player builds an audio playlist from the saved paragraph WAV files, so playback continues from one paragraph to the next without gaps in the workflow. The table of contents comes from the Markdown headings. Previous section and Next section jump between headings, and the table of contents jumps to any section.

Reading progress is saved in AsyncStorage under `@dialogos/progress/<document id>`. It stores the paragraph, the playback time, and the update time. The Player restores it when you reopen the document. Deleting a document also deletes its progress.

For background playback, Dialogos sets the audio mode to play in the background and keeps the playlist active for lock-screen controls. The controls show the document title, play and pause, seek, and previous and next paragraph.

## Explain

Select text in the Reader to open the selection card. Explain sends the passage and surrounding context to an OpenAI-compatible endpoint, by default OpenRouter at `https://openrouter.ai/api/v1`, and shows a silent written explanation. The explanation sheet offers **Ask** (starts the voice conversation with the passage as context) and **Copy** (copies the explanation). The selection card also offers Save to Notes, Copy quote, and Share quote using the exact selected text.

Set the Explain server, model, and API key in Settings. A free OpenRouter model ID works, for example `deepseek/deepseek-chat:free`.

## Voice conversations

The movable mic orb on the Reader and the Player is the Ask affordance. Tapping it opens the shared `AskSheet` and starts a live voice conversation, pausing narration if it is playing. Dialogos opens a WebSocket to `wss://agent.deepgram.com/v1/agent/converse` with the Deepgram API key from Settings, sends a `Settings` message, and streams microphone audio as 16-bit PCM. Ending the conversation resumes narration from the paused paragraph.

The microphone capture runs in a hidden WebView with `getUserMedia` and echo cancellation enabled, then downsamples to 16 kHz PCM. This is the only capture source in Expo Go that can apply echo cancellation, which lets the agent hear a barge-in without hearing itself through the speaker. If a device still echoes, set `MUTE_MIC_WHILE_AGENT_SPEAKS` to `true` in `src/conversation/useVoiceConversation.ts` to stop sending microphone audio while the agent speaks.

The agent gets the document title, the current section, the current paragraph, and the reading position in its prompt. It has two client-side functions:

- `search_document` searches the whole Markdown document on the phone and returns the best passages.
- `continue_reading` ends the conversation and resumes narration.

Agent answers arrive as PCM audio and stream to the same hidden WebView, which plays them with the Web Audio API. Playback starts while the answer arrives, without a WAV file round trip.

The conversation voice comes from the Conversation voice setting.

## Android keyboard behavior

Dialogos dismisses the keyboard before it opens the Android PDF picker. Some Android devices keep the app window at the keyboard height after the keyboard closes. Dialogos resets the keyboard spacing after the keyboard closes. Dialogos also checks the window height at launch, on resume, and after the keyboard closes. If the window is shorter than the screen, Dialogos asks Android to measure the window again.

## Local storage

Document metadata stays in AsyncStorage under `@dialogos/documents`. Document files stay in the private app storage under `dialogos/documents/<document id>/`.

- `source.pdf`, `source.epub`, or `source.m4b` stores the imported original.
- `epub/` stores the unpacked EPUB and its styled reader page.
- `transcript.json` stores the Deepgram transcript of an audiobook.
- `document.md` stores the extracted Markdown used for narration, search, and synchronization.
- `audio/paragraph-0001.wav` stores the generated audio for each paragraph.
- `audio/paragraph-0001.json` stores the paragraph text, audio size, matched word timestamps, and the Deepgram transcript.

The Library shows the storage used by each document and the total storage used by the app. Deleting a document removes its folder and its metadata.

## MVP batch plan (complete)

All seven batches are complete:

1. Foundation: Repository, Expo app shell, four screens, local preferences, and first-launch introduction. Complete.
2. PDF to Markdown and Library: PDF import, text and OCR extraction, Markdown storage, document search, storage use, deletion, and PDF reading. Complete.
3. Audio preparation with Pocket TTS: Server connection, paragraph audio generation, local WAV storage, and resume recovery. Complete.
4. Word timestamps and synchronized narration: Deepgram pre-recorded transcription, word matching, and highlighting in the Player. Complete.
5. Reader and playback controls: Table of contents, section navigation, progress restore, background playback, and lock-screen controls. Complete.
6. Voice conversation: Deepgram Voice Agent, microphone toggle, local passage retrieval, context function calling, and spoken continuation. Complete.
7. Hardening: Error states, storage checks, privacy notices, and a full regression pass. Complete.

## Shipped after the MVP

These are implemented in the current app and design package, not a roadmap:

- **Light and dark themes.** Full light and dark palettes, a System/Light/Dark theme setting, and self-hosted Inter + Newsreader type. Every screen was rebuilt from the two-theme design export and handoff in `design/` (see `design/README.md`).
- **Voice orb and Ask sheet.** A movable mic orb on the Reader and Player opens the shared voice Ask sheet for live conversation about the current passage or page.
- **Notes.** A Notes tab with named collections, cross-document quotes, source links, and personal comments.
- **HTML and plain text import.** Imported with heading detection; plain text exposes paragraph groups for five-paragraph playback batches.
- **Audiobook transcript alignment.** Audiobook transcripts align with companion ebook text, alongside M4B chapter markers and playback.
- **Reader selection and narration.** Select text on the book page and start narration from the Reader.

## Privacy

Dialogos does not require an account or a sign-in. Preferences and document metadata stay in local AsyncStorage on the phone. PDF content and Markdown stay in the private storage of the app. Audio preparation sends paragraph text to the laptop TTS server. Word matching sends paragraph audio to Deepgram. Voice conversations send the current context and relevant document passages to Deepgram.

## MVP boundary

The laptop-hosted Pocket TTS server is an MVP arrangement only. The production TTS hosting architecture is not selected yet.
