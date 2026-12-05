/* Git build: shob file repo-te ache — just verify + package.json banao */
const fs = require('fs');
const path = require('path');

const must = [
  'public/index.html',
  'public/app.js',
  'public/style.css',
  'public/sw.js',
  'built/handler.js',
  'vercel.json'
];
for (const f of must) {
  if (!fs.existsSync(path.join(process.cwd(), f))) {
    console.error('MISSING:', f);
    process.exit(1);
  }
}
fs.writeFileSync(
  path.join(process.cwd(), 'package.json'),
  JSON.stringify({ name: 'poriksha-room', version: '1.0.0', private: true }, null, 2)
);
console.log('build ok (git — files already in repo)');
