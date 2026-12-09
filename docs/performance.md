# Device builds and media storage
Run npm ci, npm run check, npm run build:devices with Node >=20.19.
Outputs: dist-phone, dist-tablet, dist-desktop. Default build detects device at startup.
Deploy each directory independently (e.g. phone/tablet/desktop origins); explicit builds pin their profile. These are browser builds, not APK/IPA.
Phone: 8 items/page, 480p cap. Tablet: 12 items/page, 720p cap. Desktop: 18 items/page, 1080p cap. Caps apply only to catalog variants; legacy sources cannot be transcoded client-side.
Use scripts/prepare-media.sh VIDEO POSTER OUTPUT_DIR to generate authorized MP4/WebP variants.
Upload output to your own storage, configure HTTPS, byte-range requests, correct Content-Type, CORS and cache headers; adapt storage/catalog.example.json and set VITE_CATALOG_URL at build time. Example URLs are placeholders, no live storage provisioned.
Browser console: filmPerf() returns bounded local samples and resource durations/bytes. Cross-origin resource bytes require Timing-Allow-Origin. iframe.load_ms is not video startup. No remote telemetry.
Synthetic baseline: ffmpeg testsrc2 3s/24fps H264 ultrafast CRF23: 480p 968324 B, 720p 2229126 B, 1080p 4794908 B. Synthetic WebP quality75: 320px 5554 B, 640px 15546 B, 960px 33730 B. No production measurements or device pass claims.
Acceptance: compare cold/warm LCP, transfer bytes, video canplay, stall duration, real phone tap-to-watch and trailer flow, iOS Safari, Android Chrome, iPad Safari. LCP <=2.5s and video startup <=3s are targets, not measured results. HLS ABR and real P2P remain future work.
