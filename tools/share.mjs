// 친구에게 보낼 "파일 하나짜리" 게임을 만든다: dist-share/불과얼음.html
// 사용: npm run share  (만든 html 파일 하나만 보내면 브라우저로 열어서 바로 플레이)
import { build } from 'vite';
import { readFileSync, writeFileSync, readdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';

const out = 'dist-share';
rmSync(out, { recursive: true, force: true });
await build({
  configFile: false,
  base: './',
  logLevel: 'warn',
  publicDir: false,
  build: {
    outDir: out,
    cssCodeSplit: false,
    assetsInlineLimit: 100_000_000,
    modulePreload: false,
    chunkSizeWarningLimit: 5000,
    rollupOptions: { output: { codeSplitting: false } },
  },
});

const dir = join(out, 'assets');
const files = readdirSync(dir);
let html = readFileSync(join(out, 'index.html'), 'utf8');
// 파일 하나로 열 때는 설치용 정보(매니페스트·아이콘)가 필요 없다
html = html.replace(/\s*<link rel="(manifest|apple-touch-icon|icon)"[^>]*>/g, '');
html = html.replace(/<link rel="stylesheet"[^>]*href="\.\/assets\/([^"]+)"[^>]*>/g, (_, f) => `<style>${readFileSync(join(dir, f), 'utf8')}</style>`);
html = html.replace(/<script type="module"[^>]*src="\.\/assets\/([^"]+)"[^>]*><\/script>/g, (_, f) =>
  `<script type="module">${readFileSync(join(dir, f), 'utf8').replace(/<\/script/gi, '<\\/script')}</script>`);
if (/src="\.\/assets|href="\.\/assets/.test(html)) throw new Error('인라인되지 않은 파일이 남았습니다');
const name = join(out, '불과얼음.html');
writeFileSync(name, html);
rmSync(join(out, 'index.html'));
rmSync(dir, { recursive: true, force: true });
console.log(`만들었다: ${name} (${(html.length / 1024 / 1024).toFixed(2)} MB, 원래 파일 ${files.length}개)`);
