# SynthDigest

AI news as Instagram carousels.

## Make a carousel

```
npm install
npx playwright install chromium
npm run render -- posts/2026-12-25-eim1-wedding
```

Each post is a folder in `posts/` with:

- `post.json`: the words, the color theme and the type of each slide
- `caption.txt`: the Instagram caption, with the source
- `slides/`: the finished 1080x1350 JPEGs, made by the command above

Slide types: `cover`, `text`, `number`, `times`, `graph`, `sides`, `close`.
Themes: `mint`, `lilac`, `sky`, `citron`.

If text is too long for a slide, the command names the slide and fails.
A post can have 2 to 10 slides.

This repository is public. Keep passwords and access tokens out of it.
