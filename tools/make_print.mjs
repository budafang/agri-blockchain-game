// Build a print-only copy of the deck for PDF export (served assets come from the local dev server).
import { readFileSync, writeFileSync } from 'node:fs';
const [src, out, base] = process.argv.slice(2);
let h = readFileSync(src, 'utf8');
// drop all scripts (print CSS already lays out every slide), keep markup
h = h.replace(/<script\b[\s\S]*?<\/script>/g, '');
// drop interactive game slides
h = h.replace(/<!-- GAME [^>]*-->/g, '');
h = h.replace(/<section class="slide slide-game[\s\S]*?<\/section>\s*(?=<section|<\/main>|<!--)/g, '');
const css = `
@page { size: 1920px 1080px; margin: 0; }
html, body { margin: 0 !important; padding: 0 !important; }
.game-dock, .deck-controls, .edit-hotzone, .edit-toggle, .edit-banner, .yt-ext-btn { display: none !important; }
.reveal, .step-item, [class*="reveal"] { opacity: 1 !important; transform: none !important; animation: none !important; transition: none !important; }
* { -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }
.video-theater { position: relative; background: #111 center / cover no-repeat; }
.video-theater .pdf-yt { position: absolute; left: 50%; bottom: 28px; transform: translateX(-50%); background: rgba(0,0,0,0.72); color: #fff; font: 700 26px/1.3 sans-serif; padding: 12px 26px; border-radius: 999px; white-space: nowrap; }
`;
h = h.replace('</head>', `<base href="${base}">\n<style>${css}</style>\n</head>`);
// static thumbnail + link text for each video
h = h.replace(/<div class="video-theater" data-video-id="([\w-]+)" data-video-url="([^"]+)"><\/div>/g,
    (_, id, url) => `<div class="video-theater" style="background-image:url('https://i.ytimg.com/vi/${id}/hqdefault.jpg')"><span class="pdf-yt">▶ ${url}</span></div>`);
writeFileSync(out, h);
const n = (h.match(/<section class="slide[ "]/g) || []).length;
console.log('slides in print copy:', n);
