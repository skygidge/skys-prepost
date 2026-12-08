#!/bin/bash
# Known-by-construction P5 fixture. No downloads, no source modifications.
set -euo pipefail
usage() {
  cat <<'HELP'
Usage: bash scripts/make-golden-video.sh --a1 AERIAL.mp4 --broll GROUND.mp4 \
  --bts-1 BTS1.mp4 --bts-2 BTS2.mp4 --bts-3 BTS3.mp4 \
  --confirm-provenance [--output test/golden/golden.mp4] [--check-only]

By passing --confirm-provenance you attest:
  * --a1 is genuine Antigravity A1 aerial footage, not another drone/camera.
  * --broll is neutral ground/underwater footage, without aircraft, aerials,
    Insta360 advertising, CTAs, or extra feature/BTS sequences.
  * BTS1/2/3 visibly show the A1 capture setup corresponding respectively to
    360 reframing, immersive flight, and invisible-drone footage in --a1.
Supply curated clips with those properties; labels cannot make false footage true.
All inputs are muted and looped. Output is 720 seconds, 1080p30 H.264/AAC,
with 180 seconds (25%) from --a1, three feature/BTS pairs, a dedicated
85–305 second segment, and CTA onsets at 200 and 571 seconds.
No automatic download is attempted. Obtain a verified official A1 source or
ask Sky for one. --check-only probes inputs without rendering or using say.
Requires ffmpeg with overlay/libx264, ffprobe, macOS say, the project's
existing Node canvas package (for static label PNGs), and ~1 GB free.
Existing outputs are never overwritten. Temporary render files are cleaned.
HELP
}
die() { echo "ERROR: $*" >&2; exit 1; }
a1='' broll='' bts1='' bts2='' bts3='' confirmed=0 check=0
root="$(cd "$(dirname "$0")/.." && pwd)"
output="$root/test/golden/golden.mp4"
while (($#)); do
  case "$1" in
    --help|-h) usage; exit 0 ;;
    --confirm-provenance) confirmed=1; shift ;;
    --check-only) check=1; shift ;;
    --a1|--broll|--bts-1|--bts-2|--bts-3|--output)
      (($# >= 2)) || die "$1 requires a path"
      case "$1" in
        --a1) a1="$2" ;; --broll) broll="$2" ;;
        --bts-1) bts1="$2" ;; --bts-2) bts2="$2" ;; --bts-3) bts3="$2" ;;
        --output) output="$2" ;;
      esac
      shift 2 ;;
    *) die "Unknown argument: $1 (use --help)" ;;
  esac
done
[[ -n "$a1" && -n "$broll" && -n "$bts1" && -n "$bts2" && -n "$bts3" ]] || die 'Missing source footage. Supply --a1, --broll, and --bts-1/2/3; see --help. No footage will be guessed or downloaded.'
((confirmed)) || die 'Source provenance must be explicitly attested with --confirm-provenance (see --help).'
for cmd in ffmpeg ffprobe; do command -v "$cmd" >/dev/null || die "$cmd is required"; done
for src in "$a1" "$broll" "$bts1" "$bts2" "$bts3"; do
  [[ -f "$src" && -r "$src" ]] || die "Source is missing or unreadable: $src"
  [[ "$(ffprobe -v error -select_streams v:0 -show_entries stream=codec_type -of csv=p=0 "$src")" == video ]] || die "Source has no readable video: $src"
  duration="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "$src")"
  awk -v d="$duration" 'BEGIN { exit !(d > 0) }' || die "Source has invalid duration: $src"
  echo "Verified readable video (${duration}s): $src"
done
((check == 0)) || { echo 'Input probes passed. Camera provenance remains a user attestation, not a metadata inference.'; exit 0; }
command -v say >/dev/null || die 'macOS say is required'
[[ ! -e "$output" ]] || die "Refusing to overwrite: $output"
filters="$(ffmpeg -hide_banner -filters 2>/dev/null)"
[[ "$filters" == *overlay* ]] || die 'ffmpeg needs overlay support'
command -v node >/dev/null || die 'Node.js is required for canvas label PNGs'
node -e 'require(require.resolve("canvas",{paths:[process.argv[1]]}))' "$root" || die 'The existing project canvas package must be installed'
encoders="$(ffmpeg -hide_banner -encoders 2>/dev/null)"
[[ "$encoders" == *libx264* ]] || die 'ffmpeg needs libx264 support'
mkdir -p "$(dirname "$output")"
output="$(cd "$(dirname "$output")" && pwd)/$(basename "$output")"
work="$(mktemp -d "$(dirname "$output")/.golden-build.XXXXXX")"
trap 'rm -rf "$work"' EXIT
trap 'exit 130' INT TERM
# All generated filter paths are relative to this private work directory.
# External source paths are passed only as quoted ffmpeg input arguments.
abspath() { local dir; dir="$(cd "$(dirname "$1")" && pwd)"; printf '%s/%s' "$dir" "$(basename "$1")"; }
a1="$(abspath "$a1")"; broll="$(abspath "$broll")"
bts1="$(abspath "$bts1")"; bts2="$(abspath "$bts2")"; bts3="$(abspath "$bts3")"
output="$(abspath "$output")"
cd "$work"
cat > render-label.cjs <<'JS'
const { createRequire } = require('node:module')
const { writeFileSync } = require('node:fs')
const [root, output, label, dedicated, cta] = process.argv.slice(2)
const { createCanvas } = createRequire(root + '/package.json')('canvas')
const canvas = createCanvas(1920, 1080), ctx = canvas.getContext('2d')
function text(value, y, size, color = 'white') {
  ctx.font = `bold ${size}px Helvetica`
  const width = Math.min(1810, ctx.measureText(value).width + 30)
  ctx.fillStyle = 'rgba(0,0,0,0.82)'; ctx.fillRect(35, y - 10, width, size + 25)
  ctx.fillStyle = color; ctx.textBaseline = 'top'; ctx.fillText(value, 50, y, 1780)
}
if (cta === 'yes') text('LINK IN DESCRIPTION - ANTIGRAVITY A1', 900, 50, 'yellow')
else {
  if (dedicated === 'yes') text('INSTA360 SEGMENT - SPONSORED', 40, 44)
  text(label, 120, 54)
}
writeFileSync(output, canvas.toBuffer('image/png'))
JS
node render-label.cjs "$root" cta.png '' no yes
segment() {
  local id="$1" src="$2" seconds="$3" label="$4" dedicated="$5" cta="${6:-}"
  node render-label.cjs "$root" "label$id.png" "$label" "$dedicated" no
  local vf="[0:v]scale=1920:1080:force_original_aspect_ratio=decrease,pad=1920:1080:(ow-iw)/2:(oh-ih)/2,setsar=1,fps=30[base];[base][1:v]overlay=0:0[labels];[labels][2:v]overlay=0:0"
  if [[ -n "$cta" ]]; then
    vf+=":enable='gte(t,$cta)*lt(t,$((cta+10)))'"
  else
    vf+=":enable=0"
  fi
  vf+='[video]'
  ffmpeg -nostdin -hide_banner -loglevel warning -stream_loop -1 -i "$src" -loop 1 -framerate 30 -i "label$id.png" -loop 1 -framerate 30 -i cta.png -t "$seconds" -an -filter_complex "$vf" -map '[video]' \
    -c:v libx264 -preset veryfast -pix_fmt yuv420p -b:v 4500k -minrate 4500k -maxrate 4500k -bufsize 9000k \
    -x264-params 'nal-hrd=cbr:force-cfr=1' -g 60 -video_track_timescale 90000 "$id.mp4"
  printf "file '%s.mp4'\n" "$id" >> concat.txt
}
segment 00 "$broll" 85 'INTRO - NEUTRAL VLOG' no
segment 01 "$broll" 30 'Antigravity A1 - product introduction' yes
segment 02 "$a1" 30 'KEY FEATURE 1 - 360 reframing' yes
segment 03 "$bts1" 30 'BTS 1 - 360 reframing capture setup' yes
segment 04 "$a1" 30 'KEY FEATURE 2 - immersive flight' yes 25
segment 05 "$bts2" 30 'BTS 2 - immersive flight capture setup' yes
segment 06 "$a1" 30 'KEY FEATURE 3 - invisible drone' yes
segment 07 "$bts3" 30 'BTS 3 - invisible drone capture setup' yes
segment 08 "$broll" 10 'Insta360 segment - closing product thoughts' yes
segment 09 "$broll" 90 'VLOG - back to the day' no
segment 10 "$a1" 90 'AERIAL B-ROLL' no
segment 11 "$broll" 235 'OUTRO - NEUTRAL VLOG' no 86

audio_inputs=() audio_filter='' audio_labels='' index=1
narrate() {
  local when="$1" text="$2"
  say -r 155 -o "voice$index.aiff" "$text"
  local spoken
  spoken="$(ffprobe -v error -show_entries format=duration -of csv=p=0 "voice$index.aiff")"
  awk -v d="$spoken" 'BEGIN {exit !(d < 29)}' || die 'Narration is too long for its slot'
  audio_inputs+=(-i "voice$index.aiff")
  audio_filter+="[$index:a]aresample=48000,adelay=$((when*1000)):all=1[a$index];"
  audio_labels+="[a$index]"
  index=$((index+1))
}
narrate 0 'Welcome to this travel vlog. Today we are enjoying the scenery and exploring somewhere new.'
narrate 85 'This part of the video is sponsored by Insta360. For the next few minutes I am talking about the Antigravity A1 and three of its features.'
narrate 115 'The first Antigravity A1 feature is 360 degree reframing. Here is the finished aerial shot, showing the freedom to choose your angle.'
narrate 145 'Here is the behind the scenes setup for that first A1 reframing shot, showing how it was captured.'
narrate 175 'The second Antigravity A1 feature is immersive flight. This is the finished shot from the A1.'
narrate 200 'Click the first link in the description to get the Antigravity A1.'
narrate 212 'Here is the corresponding behind the scenes capture setup for the second A1 feature, immersive flight.'
narrate 235 'The third Antigravity A1 feature is the invisible drone effect. This finished aerial shot demonstrates that effect.'
narrate 265 'Here is the behind the scenes setup showing how we captured the third A1 feature, the invisible drone effect.'
narrate 295 'That concludes my sponsored Insta360 product segment.'
narrate 305 'Now we are back to our ordinary travel vlog and the rest of our day.'
narrate 571 'One more time, the link for the A1 is in the description below.'
audio_filter+="${audio_labels}amix=inputs=$((index-1)):normalize=0,apad,atrim=duration=720[audio]"
ffmpeg -nostdin -hide_banner -loglevel warning -f concat -safe 0 -i concat.txt "${audio_inputs[@]}" \
  -filter_complex "$audio_filter" -map 0:v:0 -map '[audio]' -c:v copy -c:a aac -b:a 128k -t 720 -movflags +faststart rendered.mp4
bytes="$(wc -c < rendered.mp4 | tr -d ' ')"
duration="$(ffprobe -v error -show_entries format=duration -of csv=p=0 rendered.mp4)"
((bytes > 300*1024*1024)) || die "Rendered fixture too small: $bytes bytes"
awk -v d="$duration" 'BEGIN {exit !(d >= 719.95 && d <= 720.05)}' || die "Wrong fixture duration: $duration"
mv -n rendered.mp4 "$output"
[[ ! -e rendered.mp4 ]] || die "Output appeared during render; refusing to replace it: $output"
echo "Created $output: $bytes bytes; ${duration}s; 180s A1 aerial (25%); 3 feature/BTS pairs."
echo 'CTA 200/571s; dedicated segment 85–305s. Run golden-test.mjs against staging to measure actual answers and cost.'
