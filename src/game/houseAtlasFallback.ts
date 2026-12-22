/** Vite embeds the six original compressed WebP files in this lazy fallback
 * chunk. Unlike the public URLs, it is content-hashed with the game build.
 * Development (and the headless geometry checks) use the ordinary files. */
export const houseAtlasFallback: Record<string,string> = /* house-atlases */ {};
