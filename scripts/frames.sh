#!/bin/bash
# scripts/frames.sh <1|2> : cut one 4K shot (../film/s1-4k.mp4 or s2-4k.mp4) into public/film/v2. The shots can run separately.
# k = 4K, 3818 wide (shown at rest), d = 1920 (shown while moving), m = phones. Shot 2's first frame repeats shot 1's last, so it is dropped.
set -e
cd "$(dirname "$0")/.."; shot=$1; F=public/film/v2; T=../film/png4k/$shot; mkdir -p $F/{k,d,m} $T/{k,m}
if [ "$shot" = 1 ]; then skip=-1; k0=0; m0=0; else skip=0; k0=85; m0=57; fi
slice() { ffmpeg -v error -y -i ../film/s$shot-4k.mp4 -vf "select='gt(n,$skip)*not(mod(n,$1))',$2" -fps_mode passthrough -start_number $4 -compression_level 1 "$3/%03d.png"; }
slice 2 null $T/k $k0 & a=$!; slice 3 "crop=ih*760/1082:ih,scale=1080:-2:flags=lanczos" $T/m $m0 & b=$!; wait $a; wait $b
export F T
ls $T/k | xargs -P 6 -I{} sh -c 'n=$(basename {} .png); cwebp -quiet -q 74 -m 4 $T/k/{} -o $F/k/$n.webp && cwebp -quiet -q 74 -m 4 -sharp_yuv -resize 1920 0 $T/k/{} -o $F/d/$n.webp'
ls $T/m | xargs -P 6 -I{} sh -c 'cwebp -quiet -q 66 -m 4 $T/m/{} -o $F/m/$(basename {} .png).webp'
if [ "$shot" = 1 ]; then
  cwebp -quiet -q 80 $T/k/000.png -o public/img/door-4k.webp
  cwebp -quiet -q 80 -resize 1920 0 $T/k/000.png -o public/img/door.webp
fi
for x in k d m; do echo "$x $(ls $F/$x | wc -l) $(du -sh $F/$x | cut -f1)"; done
