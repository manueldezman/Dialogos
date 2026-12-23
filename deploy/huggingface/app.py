"""Start the Pocket TTS server on the port that Hugging Face Spaces expects.

Hugging Face Spaces route traffic to port 7860. The laptop setup uses 8000,
so the port is passed explicitly here.
"""

import subprocess
import sys

PORT = "7860"
VOICE = "my-voice.safetensors"

if __name__ == "__main__":
    subprocess.run(
        [
            sys.executable,
            "-m",
            "pocket_tts",
            "serve",
            "--host",
            "0.0.0.0",
            "--port",
            PORT,
            "--default-voice",
            VOICE,
        ],
        check=True,
    )
