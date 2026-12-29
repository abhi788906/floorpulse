#!/usr/bin/env node
/**
 * FloorPulse Performance Budget Gate (#60, #80)
 * Fails CI if the gzipped main entry JS chunk exceeds 250 KB.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const MAX_MAIN_GZIP_KB = 250;
const assetsDir = resolve(process.cwd(), 'dist/assets');
const jsFiles = readdirSync(assetsDir).filter((f) => f.endsWith('.js'));

let totalGzipBytes = 0;
let mainEntryGzipKb = 0;

console.log('=== FloorPulse Bundle Size Report ===');
for (const file of jsFiles.sort()) {
  const buf = readFileSync(resolve(assetsDir, file));
  const gz = gzipSync(buf);
  const rawKb = (buf.length / 1024).toFixed(1);
  const gzKb = (gz.length / 1024).toFixed(1);
  totalGzipBytes += gz.length;
  if (file.startsWith('index-')) {
    mainEntryGzipKb = gz.length / 1024;
  }
  console.log(`  ${file.padEnd(42)} raw=${rawKb.padStart(6)} KB  gzip=${gzKb.padStart(6)} KB`);
}

console.log(`Total JS (gzipped across ${jsFiles.length} chunks): ${(totalGzipBytes / 1024).toFixed(1)} KB`);
console.log(`Main entry chunk (gzipped): ${mainEntryGzipKb.toFixed(1)} KB (budget <= ${MAX_MAIN_GZIP_KB} KB)`);

if (mainEntryGzipKb > MAX_MAIN_GZIP_KB) {
  console.error(`FAIL: Main entry chunk exceeds ${MAX_MAIN_GZIP_KB} KB gzipped budget.`);
  process.exit(1);
}
console.log('PASS: Bundle performance budget satisfied.');
