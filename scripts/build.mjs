// Inlines the engine, coach and openers into the page and writes dist/index.html
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const page = readFileSync('src/app.html', 'utf8');
const code = readFileSync('src/engine.js', 'utf8') + '\n' + readFileSync('src/coach.js', 'utf8') + '\n' + readFileSync('src/openers.js', 'utf8');
if (!page.includes('/*ENGINE*/')) throw new Error('src/app.html is missing the /*ENGINE*/ placeholder');
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', page.replace('/*ENGINE*/', () => code));
console.log('Built dist/index.html');
