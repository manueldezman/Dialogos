---
title: Dialogos TTS
emoji: 🎙️
colorFrom: green
colorTo: yellow
sdk: docker
app_port: 7860
pinned: false
---

# Dialogos TTS

Private Pocket TTS server for the Dialogos Android app.

It runs `pocket-tts serve` with the voice profile in `my-voice.safetensors`. The app connects to it from the Pocket TTS server setting.

Endpoints:

- `GET /health` returns `{"status": "healthy"}`.
- `POST /tts` with a `text` form field returns a WAV stream.
