Builds the opening film. Run from the offline `film` folder that holds `s1-4k.mp4` and `s2-4k.mp4` (Python with numpy and opencv).

1. `repair.py fixed`: replaces the stretch where the AI clip fades between two different houses.
2. `plan.py 600`: chooses the moment each frame shows, so the camera moves evenly.
3. `build-frames.sh <python> 0:120 121:157 158:380 381:599`: draws the 600 frames into `even/`.
4. `pack.py <site dir>`: writes `public/film/v3/*.bin` and `src/film-data.ts`. Copy `even/k` to `v3/k`, and every third `even/d` and `even/m` frame as WebP for older browsers.
