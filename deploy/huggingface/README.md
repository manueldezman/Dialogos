---
title: Dialogos TTS
emoji: 🎙️
colorFrom: green
colorTo: yellow
sdk: gradio
app_file: app.py
pinned: false
---

# Dialogos TTS

Private Pocket TTS server for the Dialogos Android app.

`app.py` starts `pocket_tts serve` on port 7860 with the voice profile in `my-voice.safetensors`. The app connects to it from the Pocket TTS server setting.

Endpoints:

- `GET /health` returns `{"status": "healthy"}`.
- `POST /tts` with a `text` form field returns a WAV stream.
