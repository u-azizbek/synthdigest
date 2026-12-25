# SynthDigest

AI news as Instagram carousels, with looping 3D scenes and photos.

## Make a carousel

Needs Node 20 or newer and ffmpeg.

```
npm install
npx playwright install chromium
npm run render -- posts/2026-12-25-eim1-wedding
```

Add slide numbers at the end to redo only those, for example `... 3 7`.

Each post is a folder in `posts/`:

- `post.json`: the words and the picture of each slide. Put `*stars*` around words to color them.
- `caption.txt`: the Instagram caption, with the source
- `photos/`: `credits.txt` links to the photos used. The photo files stay out of this public repository, because the Pixabay license does not allow passing them on unchanged. Download them again to redo a photo slide.
- `slides/`: the finished 1080x1350 files. Upload the MP4 where a slide has one, otherwise the JPEG.

A slide has one picture, either:

- `"scene"`: a 5-second loop with the SynthDigest robots: `wedding`, `chip`, `hobbies`, `tiny`, `inspect` or `rings`. They live in `template/scenes.js`.
- `"photo"`: a photo file, with an optional `"focus": [0.5, 0.5]` that says which part to keep.

Under the title, a slide can have `body`, `number`, `times`, `known`, `unclear`, `follow` and `note`.

If text is too long for a slide, the command names the slide and fails.
A post can have 2 to 10 slides. Instagram takes JPEG and MP4, not GIF.

This repository is public. Keep passwords and access tokens out of it.
