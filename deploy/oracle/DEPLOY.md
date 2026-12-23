# Deploy Pocket TTS on Oracle Cloud Always Free

This guide runs the Dialogos Pocket TTS server on an always-free Oracle Cloud VM. The server stays on when your laptop is off.

## What you need

- An Oracle Cloud account with Always Free access.
- The voice file at `/home/manueldezman/repos/pocket-tts/my-voice.safetensors`.
- A terminal with SSH.

## 1. Create the VM

1. Open the Oracle Cloud console and go to Compute, then Instances.
2. Choose Create instance.
3. Set the name to `dialogos-tts`.
4. Set the image to Canonical Ubuntu 24.04, aarch64.
5. Set the shape to Ampere, `VM.Standard.A1.Flex`, with 2 OCPUs and 12 GB of memory. The always-free limit is 4 OCPUs and 24 GB in total.
6. Keep the default VCN and subnet, and assign a public IPv4 address.
7. Add your SSH public key.
8. Create the instance.

If Oracle reports no capacity for the ARM shape, try another availability domain or try again later. This is a common Always Free limitation.

## 2. Open the network port

Two firewalls must allow port 8000: the cloud security list and the VM's own firewall.

Cloud side:

1. Open the instance's subnet, then its security list.
2. Add an ingress rule for source `0.0.0.0/0`, protocol TCP, destination port `8000`.

VM side, after you log in:

```
sudo iptables -I INPUT 6 -m state --state NEW -p tcp --dport 8000 -j ACCEPT
sudo netfilter-persistent save
```

If `netfilter-persistent` is missing:

```
sudo apt install -y iptables-persistent
sudo netfilter-persistent save
```

## 3. Install Pocket TTS

Connect with SSH:

```
ssh ubuntu@<public-ip>
```

Then run:

```
sudo apt update
sudo apt install -y curl git
curl -LsSf https://astral.sh/uv/install.sh | sh
source ~/.local/bin/env
uv tool install "pocket-tts==4.0.1" --with "tokenizers<1"
```

Copy the voice file from your laptop. Run this on the laptop:

```
scp /home/manueldezman/repos/pocket-tts/my-voice.safetensors ubuntu@<public-ip>:~/my-voice.safetensors
```

Test the server once on the VM:

```
pocket-tts serve --host 0.0.0.0 --port 8000 --default-voice my-voice.safetensors
```

From your laptop or phone browser, open:

```
http://<public-ip>:8000/health
```

It should return `{"status": "healthy"}`. Stop the test with Ctrl+C.

## 4. Run it as a service

Create the service file:

```
sudo tee /etc/systemd/system/pocket-tts.service > /dev/null <<'EOF'
[Unit]
Description=Pocket TTS server
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=ubuntu
WorkingDirectory=/home/ubuntu
ExecStart=/home/ubuntu/.local/bin/pocket-tts serve --host 0.0.0.0 --port 8000 --default-voice my-voice.safetensors
Restart=on-failure
RestartSec=5

[Install]
WantedBy=multi-user.target
EOF
```

Then start it:

```
sudo systemctl daemon-reload
sudo systemctl enable --now pocket-tts
sudo systemctl status pocket-tts
```

## 5. Connect Dialogos

1. Open Dialogos Settings.
2. Set the Pocket TTS server to `http://<public-ip>:8000`.
3. Tap Test connection. It should say Server reachable.
4. Import a document and prepare its narration.

## Notes

- The public IP can change if you stop and start the instance. Reserve a public IP in Oracle, or update the address in Settings.
- The server has no authentication. Anyone who knows the address can use it. You can narrow the security list to your own network, but your phone address may change.
- The connection is plain HTTP, so paragraph text crosses the internet unencrypted. If that matters, put Caddy in front with a domain name for HTTPS, and I can add that step.
- The ARM CPU has no GPU. Speed is comparable to the laptop, but the VM stays on.
- Always Free resources can be reclaimed if the instance is stopped for a long time. Keep it running.
