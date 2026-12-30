import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      react(),
      tailwindcss(),
      // A lazy, versioned backup of the house images. Only requested when a
      // public image is slow or missing (e.g. stale Pages/browser cache).
      {
        name:'house-atlas-fallback',
        enforce:'pre',
        transform(code,id){
          if(!id.endsWith('/src/game/houseAtlasFallback.ts'))return;
          const images:Record<string,string>={};
          for(const style of ['timber','stone','hall','barn','jetty','thatch']){
            const data=fs.readFileSync(path.resolve(__dirname,'public/assets/house-concepts',style+'.webp'));
            images[style]='data:image/webp;base64,'+data.toString('base64');
          }
          return code.replace('/* house-atlases */ {}',JSON.stringify(images));
        },
      },
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
          // The legacy URL serves the same full built game, not a redirect.
          // The document base points to the site root for models and UI assets.
          const legacyEntry = path.resolve(distDir,'public');
          fs.mkdirSync(legacyEntry,{recursive:true});
          const builtEntry = fs.readFileSync(path.join(distDir,'index.html'),'utf8');
          fs.writeFileSync(path.join(legacyEntry,'play.html'),
            builtEntry.replace('<head>', '<head>\n    <base href="../">'));

        },
      },
    ],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
