# Photo pipeline (cutout, face alignment, upscale, relight) — 100 % local models, no paid APIs.
#   docker build -t banner-studio-vision services/vision
# Models download once into /models on first use (sha256-pinned); keep it on a volume.
FROM python:3.13-slim
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 VISION_BACKEND=local \
    VISION_DATA_DIR=/data U2NET_HOME=/models/rembg
# OpenCV/MediaPipe runtime libs + Mesa's CPU Vulkan driver for the Real-ESRGAN ncnn binary
# (it falls back to a sharpened Lanczos upscale if Vulkan is unavailable).
RUN apt-get update && apt-get install -y --no-install-recommends \
      libgl1 libglib2.0-0 libgomp1 libvulkan1 mesa-vulkan-drivers unzip \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /srv
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY app ./app
RUN useradd -m vision && mkdir -p /data /models && ln -s /models .assets && chown -R vision /data /models /srv
USER vision
VOLUME ["/data", "/models"]
EXPOSE 8100
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8100"]
