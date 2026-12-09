# Device builds and media storage
Run npm ci, npm run check, npm run build:devices with Node >=20.19.
Outputs: dist-phone, dist-tablet, dist-desktop. Default build detects device at startup.
Deploy each directory independently (e.g. phone/tablet/desktop origins); explicit builds pin their profile. These are browser builds, not APK/IPA.
Phone: 8 items/page, 480p cap. Tablet: 12 items/page, 720p cap. Desktop: 18 items/page, 1080p cap. Caps apply only to catalog variants; legacy sources cannot be transcoded client-side.
Use scripts/prepare-media.sh VIDEO POSTER OUTPUT_DIR to generate authorized MP4/WebP variants.
Upload output to your own storage, configure HTTPS, byte-range requests, correct Content-Type, CORS and cache headers; adapt storage/catalog.example.json and set VITE_CATALOG_URL at build time. Example URLs are placeholders, no live storage provisioned.
Browser console: filmPerf() returns bounded local samples and resource durations/bytes. Cross-origin resource bytes require Timing-Allow-Origin. iframe.load_ms is not video startup. No remote telemetry.
Measured local synthetic fixture (FFmpeg testsrc2 1920x1080, 3s/24fps, H264 ultrafast CRF23, then re-encoded): MP4 480p 929435 B, 720p 2152679 B, 1080p 4623218 B; WebP poster quality75 320px 2942 B, 640px 7754 B, 960px 12178 B. Local HTTP HEAD 200, range 0-1023 returned 206 and 1024 bytes, invalid range 416. Chromium navigation blocked by administrator; no live page metrics or browser validation. Git clone failed DNS and npm cache empty; full application build not verified.
Acceptance: compare cold/warm LCP, transfer bytes, video canplay, stall duration, real phone tap-to-watch and trailer flow, iOS Safari, Android Chrome, iPad Safari. LCP <=2.5s and video startup <=3s are targets, not measured results. HLS ABR and real P2P remain future work.

## Local origin
Create media-output, copy generated media and a catalog JSON with real authorized URLs, then run `npm run storage:serve`. Set MEDIA_ROOT, MEDIA_PORT, MEDIA_HOST and MEDIA_CORS_ORIGIN as needed. Default binds loopback; a public deployment needs TLS reverse proxy, appropriate access policy, persistent storage and monitoring. The local smoke test does not imply a persistent deployed service.

## HLS + local load benchmark (2026-12-09)
Run `bash scripts/prepare-hls.sh VIDEO OUTPUT_DIR` for H.264 HLS renditions at 360/480/720p. The phone master has 360/480; tablet/desktop have 360/480/720. Native HLS is capability-detected; other browsers use existing MP4 variants. HLS.js/MSE playback and automatic recovery from all network errors remain unimplemented. Network hints lower the initial MP4 cap (when available); 360p requires a corresponding MP4 variant. Safari supports native HLS adaptation, but real Safari playback has not been verified. ffprobe verified all three master playlists against a synthetic 4s video.

Loopback benchmark on asynchronous media-origin prototype, 96 requests per case, no external network: poster 320px p95 1.36/5.12/8.10 ms at 1/8/24 workers; 480p MP4 range 256 KiB p95 1.96/5.16/15.65 ms; 720p range p95 1.95/5.38/13.19 ms. All 864 requests returned expected status. 24-worker throughput: 2477 poster req/s and 1600 480p range req/s. ETag 304, range 206, suffix 206, invalid 416 verified. These are loopback fixture results, not production latency or measured improvement over the previous server.
