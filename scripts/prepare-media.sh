#!/usr/bin/env bash
set -euo pipefail
# Only process assets you own or have permission to distribute.
if [ "$#" -ne 3 ]; then echo "Usage: bash scripts/prepare-media.sh VIDEO POSTER OUTPUT_DIR"; exit 2; fi
video="$1"; poster="$2"; out="$3"
mkdir -p "$out"
for height in 360 480 720 1080; do
  ffmpeg -nostdin -y -i "$video" -vf "scale=-2:$height" -c:v libx264 -preset medium -crf 23 -pix_fmt yuv420p -c:a aac -b:a 96k -movflags +faststart "$out/video-$height.mp4"
done
for width in 320 640 960; do
  ffmpeg -nostdin -y -i "$poster" -frames:v 1 -vf "scale=$width:-2" -c:v libwebp -quality 75 "$out/poster-$width.webp"
done
