# Deploy Pocket TTS to Hugging Face Spaces

This guide puts the Dialogos Pocket TTS server on a free Hugging Face CPU Space. The app then uses one stable HTTPS address instead of your laptop IP.

## What you need

- A Hugging Face account.
- The voice file at `/home/manueldezman/repos/pocket-tts/my-voice.safetensors`.
- A Hugging Face access token with write access, or the Space web upload page.

## 1. Create the Space

1. Open https://huggingface.co/new-space.
2. Set the name to `dialogos-tts`.
3. Set the SDK to Docker.
4. Choose the Blank template.
5. Choose the free CPU basic hardware.
6. Set visibility to Public, or Private if your account allows it.
7. Create the Space.

The Space address will be:

- Page: `https://huggingface.co/spaces/<owner>/dialogos-tts`
- Direct app URL: `https://<owner>-dialogos-tts.hf.space`

## 2. Add the files

The Space repository root needs three files:

- `Dockerfile` from this folder.
- `README.md` from this folder, which holds the Space metadata.
- `my-voice.safetensors`, your cloned voice file.

With git:

```
git clone https://huggingface.co/spaces/<owner>/dialogos-tts
cd dialogos-tts
cp /home/manueldezman/repos/Dialogos/deploy/huggingface/Dockerfile .
cp /home/manueldezman/repos/Dialogos/deploy/huggingface/README.md .
cp /home/manueldezman/repos/pocket-tts/my-voice.safetensors .
git add .
git commit -m "Add Dialogos Pocket TTS server"
git push
```

Use your Hugging Face token as the git password when it asks.

You can also upload the same files from the Space page with Files, then Add file.

## 3. Wait for the build

Open the Space page and watch the build logs. The first build takes several minutes because PyTorch is large. The Space is ready when the logs show `Uvicorn running on http://0.0.0.0:7860`.

## 4. Test the server

Open this address in a browser:

```
https://<owner>-dialogos-tts.hf.space/health
```

It should return:

```json
{"status": "healthy"}
```

## 5. Connect Dialogos

1. Open Dialogos Settings.
2. Set the Pocket TTS server to `https://<owner>-dialogos-tts.hf.space`.
3. Tap Test connection. It should say Server reachable.
4. Import a document and prepare its narration.

## What to expect

- Free Spaces sleep when idle. The first request after a sleep can take a minute while the container and the model start.
- CPU speed is close to your laptop, about two cores. A GPU Space would be faster but is not free.
- The model weights download on first start. They are cached while the Space runs.
- The filesystem is ephemeral. A rebuild downloads everything again.

## Troubleshooting

- Build fails on a missing audio library. Add this line before the pip install in the Dockerfile:

  ```dockerfile
  RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg libsndfile1 && rm -rf /var/lib/apt/lists/*
  ```

- The Space runs but the app cannot connect. Check the exact URL, with `https://` and no trailing slash.
- The tokenizers error appears. Keep `"tokenizers<1"` in the pip install line.
- The voice sounds wrong. Confirm that `my-voice.safetensors` is in the Space root and that the path in the CMD matches.
- The Space sleeps during a long preparation. Keep the Space page open, or prepare in smaller documents.

## Updating

Change the files in the Space repository and push again. The Space rebuilds automatically.
