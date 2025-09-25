import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const projectRoot = resolve(__dirname, '..');
const pnpmDir = resolve(projectRoot, 'node_modules/.pnpm');

async function getMiniflareDirs() {
  try {
    const entries = await readdir(pnpmDir, { withFileTypes: true });
    return entries
      .filter((entry) => entry.isDirectory() && entry.name.startsWith('miniflare@'))
      .map((entry) => resolve(pnpmDir, entry.name, 'node_modules', 'miniflare', 'dist', 'src', 'index.js'));
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.warn('[miniflare patch] pnpm directory not found, skipping patch.');
      return [];
    }
    throw error;
  }
}

async function fileExists(path) {
  try {
    const stats = await stat(path);
    return stats.isFile();
  } catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
}

async function patchFile(path) {
  const before = 'const { Youch } = require("youch");';
  const after = 'const { Youch } = await import("youch");';

  let content = await readFile(path, 'utf8');
  if (content.includes(after)) {
    console.log(`[miniflare patch] ${path} already patched.`);
    return true;
  }
  if (!content.includes(before)) {
    console.warn(`[miniflare patch] Expected import not found in ${path}, skipping.`);
    return false;
  }
  content = content.replace(before, after);
  await writeFile(path, content, 'utf8');
  console.log(`[miniflare patch] Applied dynamic import patch to ${path}.`);
  return true;
}

const targets = await getMiniflareDirs();
if (targets.length === 0) {
  console.warn('[miniflare patch] No Miniflare installations detected, skipping.');
} else {
  for (const target of targets) {
    if (await fileExists(target)) {
      try {
        await patchFile(target);
      } catch (error) {
        console.error(`[miniflare patch] Failed to patch ${target}:`, error);
      }
    }
  }
}
