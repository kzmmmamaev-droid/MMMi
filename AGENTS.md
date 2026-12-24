# Deployment
This game is served at https://kzmmmamaev-droid.github.io/MMMi/.
The main GitHub Pages Actions workflow builds the app with Vite. The repository
also has a source-branch fallback because GitHub Pages has sometimes published
raw main instead of the Actions artifact. After editing runtime source, run
`npm run build:branch` and include `public/play.html` and the generated
`public/runtime/` bundles in the same commit (remove stale hashed bundles).
This keeps the source-branch fallback synchronized with the game's code.
Do not copy the full dist asset tree into public/runtime; existing game models
and textures are already stored in public/assets. Prefer GitHub Actions as the
Pages source when repository settings are accessible.
