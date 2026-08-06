import fs from 'fs';
import path from 'path';

const distDir = 'dist';
const powerPagesDir = '.powerpages-site/web-files';

// Read the dist/index.html to find the current JS and CSS filenames
const indexHtml = fs.readFileSync(path.join(distDir, 'index.html'), 'utf-8');

// Extract JS and CSS filenames using regex
const jsMatch = indexHtml.match(/src="\.\/([^"]+\.js)"/);
const cssMatch = indexHtml.match(/href="\.\/([^"]+\.css)"/);

if (!jsMatch || !cssMatch) {
  console.error('❌ Could not find JS or CSS files in index.html');
  process.exit(1);
}

const jsFile = jsMatch[1];
const cssFile = cssMatch[1];

console.log('📦 Copying build files to Power Pages...');

// Copy index.html
const indexSrc = path.join(distDir, 'index.html');
const indexDest = path.join(powerPagesDir, 'index.html', 'index.html');
fs.copyFileSync(indexSrc, indexDest);
console.log('✅ Copied index.html');

// Copy JS file
const jsSrc = path.join(distDir, jsFile);
const jsDest = path.join(powerPagesDir, jsFile, jsFile);
if (!fs.existsSync(path.dirname(jsDest))) {
  fs.mkdirSync(path.dirname(jsDest), { recursive: true });
}
fs.copyFileSync(jsSrc, jsDest);
console.log(`✅ Copied ${jsFile}`);

// Copy CSS file
const cssSrc = path.join(distDir, cssFile);
const cssDest = path.join(powerPagesDir, cssFile, cssFile);
if (!fs.existsSync(path.dirname(cssDest))) {
  fs.mkdirSync(path.dirname(cssDest), { recursive: true });
}
fs.copyFileSync(cssSrc, cssDest);
console.log(`✅ Copied ${cssFile}`);

console.log('✨ All files copied successfully to Power Pages!');
