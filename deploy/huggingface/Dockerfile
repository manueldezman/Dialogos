FROM python:3.11-slim

WORKDIR /app

ENV PYTHONUNBUFFERED=1
ENV HF_HOME=/tmp/huggingface

RUN pip install --no-cache-dir "pocket-tts==4.0.1" "tokenizers<1"

# Upload my-voice.safetensors to the Space root.
COPY my-voice.safetensors /app/my-voice.safetensors

EXPOSE 7860

CMD ["pocket-tts", "serve", "--host", "0.0.0.0", "--port", "7860", "--default-voice", "/app/my-voice.safetensors"]
