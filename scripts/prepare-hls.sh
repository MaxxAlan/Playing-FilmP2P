#!/usr/bin/env bash
set -euo pipefail
if [ "$#" -ne 2 ]; then echo 'Usage: bash scripts/prepare-hls.sh VIDEO OUTPUT_DIR'; exit 2; fi
video="$1"; out="$2"
segment="${HLS_SEGMENT_SECONDS:-2}"
if [[ ! "$segment" =~ ^[2-8]$ ]]; then echo "HLS_SEGMENT_SECONDS must be an integer 2–8"; exit 2; fi
keyframes=$((segment*24))
mkdir -p "$out"
for spec in '360 700 900' '480 1200 1500' '720 2400 3000'; do
  read -r height rate peak <<< "$spec"
  mkdir -p "$out/$height"
  ffmpeg -nostdin -loglevel error -y -i "$video" -map 0:v:0 -map '0:a:0?' -vf "scale=-2:$height,fps=24" -c:v libx264 -preset fast -pix_fmt yuv420p -b:v "${rate}k" -maxrate "${peak}k" -bufsize "$((peak*2))k" -g "$keyframes" -keyint_min "$keyframes" -sc_threshold 0 -c:a aac -b:a 96k -ac 2 -f hls -hls_time "$segment" -hls_playlist_type vod -hls_flags independent_segments -hls_segment_filename "$out/$height/seg-%05d.ts" "$out/$height/index.m3u8"
done
for profile in phone tablet desktop; do
  master="$out/master-$profile.m3u8"
  printf '#EXTM3U\n#EXT-X-VERSION:3\n#EXT-X-INDEPENDENT-SEGMENTS\n' > "$master"
  printf '#EXT-X-STREAM-INF:BANDWIDTH=1100000\n360/index.m3u8\n#EXT-X-STREAM-INF:BANDWIDTH=1800000\n480/index.m3u8\n' >> "$master"
  if [ "$profile" != phone ]; then printf '#EXT-X-STREAM-INF:BANDWIDTH=3500000\n720/index.m3u8\n' >> "$master"; fi
done
