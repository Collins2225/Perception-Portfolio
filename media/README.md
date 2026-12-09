# Project media

Put real footage or screenshots of each project in this folder, then list them in
`manifest.json`. Cards without an entry keep their emoji icon.

```json
{
  "project-1": { "src": "project-1.mp4", "poster": "project-1.jpg", "alt": "YOLO detections on the robot camera feed" },
  "project-2": { "src": "project-2.jpg", "alt": "Voice assistant interface" }
}
```

- Keys are `project-1` to `project-6`, in the same order as the cards on the Projects page.
- Videos: `.mp4` (H.264), muted and looping. They play only while on screen. Aim for under 8 MB and about 1280 px wide.
- Images: `.jpg`, `.png` or `.webp`.
- The optional `poster` is the image shown before a video plays.
- The optional `pos` sets which part of the image stays visible when the card crops it, e.g. `"50% 100%"` keeps the bottom edge.
