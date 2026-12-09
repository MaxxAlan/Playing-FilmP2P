#!/usr/bin/env bash
set -euo pipefail
if [[ "$#" -ne 2 && "$#" -ne 3 ]] || [[ "$#" -eq 3 && "$3" != --with-mp4 ]]; then echo 'Usage: bash scripts/prepare-hls.sh VIDEO NEW_OUTPUT_DIR [--with-mp4]'; exit 2; fi
shared="${3:-}"
video="$1"; out="$2"
segment="${HLS_SEGMENT_SECONDS:-2}"
if [[ ! "$segment" =~ ^[2-8]$ ]]; then echo 'HLS_SEGMENT_SECONDS must be an integer 2–8'; exit 2; fi
if [[ -e "$out" ]]; then echo 'Output already exists; use a new versioned directory'; exit 2; fi
source_height=$(ffprobe -v error -select_streams v:0 -show_entries stream=height -of csv=p=0 "$video" | head -n 1)
[[ "$source_height" =~ ^[0-9]+$ ]] && ((source_height >= 2)) || { echo 'Invalid video height'; exit 2; }
keyframes=$((segment*24))
mkdir -p "$out"
heights=()
economy="${HLS_ECONOMY:-0}"
[[ "$economy" == 0 || "$economy" == 1 ]] || { echo 'HLS_ECONOMY must be 0 or 1'; exit 2; }
specs=('360 700 900' '480 1200 1500' '720 2400 3000' '1080 4200 5200')
if [[ "$economy" == 1 ]]; then specs=('240 300 400' "${specs[@]}"); fi
for spec in "${specs[@]}"; do
  read -r height rate peak <<< "$spec"
  if ((height > source_height)); then
    if ((${#heights[@]})); then continue; fi
    height=$((source_height / 2 * 2))
  fi
  mkdir -p "$out/$height"
  if [[ "$shared" == --with-mp4 ]]; then
    mp4="$(dirname "$out")/video-$height.mp4"
    [[ ! -e "$mp4" ]] || { echo 'MP4 output already exists'; exit 2; }
    ffmpeg -nostdin -loglevel error -n -i "$video" -map 0:v:0 -map '0:a:0?' -vf "scale=-2:$height,fps=24" -c:v libx264 -preset fast -pix_fmt yuv420p -b:v "${rate}k" -maxrate "${peak}k" -bufsize "$((peak*2))k" -g "$keyframes" -keyint_min "$keyframes" -sc_threshold 0 -flags +cgop -c:a aac -b:a 96k -ac 2 -movflags +faststart "$mp4"
    ffmpeg -nostdin -loglevel error -n -i "$mp4" -map 0:v:0 -map '0:a:0?' -c copy -f hls -hls_time "$segment" -hls_playlist_type vod -hls_flags independent_segments -hls_segment_filename "$out/$height/seg-%05d.ts" "$out/$height/index.m3u8"
  else
  ffmpeg -nostdin -loglevel error -y -i "$video" -map 0:v:0 -map '0:a:0?' -vf "scale=-2:$height,fps=24" -c:v libx264 -preset fast -pix_fmt yuv420p -b:v "${rate}k" -maxrate "${peak}k" -bufsize "$((peak*2))k" -g "$keyframes" -keyint_min "$keyframes" -sc_threshold 0 -c:a aac -b:a 96k -ac 2 -f hls -hls_time "$segment" -hls_playlist_type vod -hls_flags independent_segments -hls_segment_filename "$out/$height/seg-%05d.ts" "$out/$height/index.m3u8"
  fi
  heights+=("$height")
done
node "$(dirname "${BASH_SOURCE[0]}")/write-hls-masters.mjs" "$out" "${heights[@]}"
