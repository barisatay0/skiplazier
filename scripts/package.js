import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '..');
const releaseDir = path.join(projectRoot, 'release');

const pkg = JSON.parse(fs.readFileSync(path.join(projectRoot, 'package.json'), 'utf-8'));
const version = pkg.version;

// Precomputed CRC-32 table (IEEE 802.3)
const crcTable = new Uint32Array(256);
for (let i = 0; i < 256; i++) {
  let c = i;
  for (let j = 0; j < 8; j++) {
    c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
  }
  crcTable[i] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function dosDateTime(date) {
  const year = Math.max(1980, date.getFullYear());
  const dosDate = ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  const dosTime = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  return { dosDate, dosTime };
}

/** Write a deterministic, POSIX-path ZIP archive with zero external dependencies. */
function writeZip(outPath, entries) {
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  // Sort entries for reproducible archives
  const sorted = [...entries].sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of sorted) {
    const nameBuf = Buffer.from(entry.name, 'utf-8');
    const raw = fs.readFileSync(entry.absPath);
    const stat = fs.statSync(entry.absPath);
    const { dosDate, dosTime } = dosDateTime(stat.mtime);
    const crc = crc32(raw);
    const compressed = zlib.deflateRawSync(raw, { level: 9 });
    const useDeflate = compressed.length < raw.length;
    const method = useDeflate ? 8 : 0;
    const payload = useDeflate ? compressed : raw;

    // Local file header (30 bytes + name)
    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0); // signature
    localHeader.writeUInt16LE(20, 4);         // version needed to extract
    localHeader.writeUInt16LE(0x0800, 6);     // UTF-8 filename flag
    localHeader.writeUInt16LE(method, 8);
    localHeader.writeUInt16LE(dosTime, 10);
    localHeader.writeUInt16LE(dosDate, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(payload.length, 18);
    localHeader.writeUInt32LE(raw.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);         // extra length

    localParts.push(localHeader, nameBuf, payload);

    // Central directory file header (46 bytes + name)
    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0); // signature
    centralHeader.writeUInt16LE(20, 4);         // version made by
    centralHeader.writeUInt16LE(20, 6);         // version needed to extract
    centralHeader.writeUInt16LE(0x0800, 8);     // UTF-8 filename flag
    centralHeader.writeUInt16LE(method, 10);
    centralHeader.writeUInt16LE(dosTime, 12);
    centralHeader.writeUInt16LE(dosDate, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(payload.length, 20);
    centralHeader.writeUInt32LE(raw.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);         // extra length
    centralHeader.writeUInt16LE(0, 32);         // comment length
    centralHeader.writeUInt16LE(0, 34);         // disk number start
    centralHeader.writeUInt16LE(0, 36);         // internal file attributes
    centralHeader.writeUInt32LE(0, 38);         // external file attributes
    centralHeader.writeUInt32LE(offset, 42);    // local header offset

    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + payload.length;
  }

  const centralSize = centralParts.reduce((sum, b) => sum + b.length, 0);

  // End of central directory record (22 bytes)
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);
  eocd.writeUInt16LE(0, 4);
  eocd.writeUInt16LE(0, 6);
  eocd.writeUInt16LE(sorted.length, 8);
  eocd.writeUInt16LE(sorted.length, 10);
  eocd.writeUInt32LE(centralSize, 12);
  eocd.writeUInt32LE(offset, 16);
  eocd.writeUInt16LE(0, 20);

  fs.writeFileSync(outPath, Buffer.concat([...localParts, ...centralParts, eocd]));
}

function collectFiles(baseDir, shouldIgnore = () => false, rel = '') {
  const results = [];
  const fullDir = rel ? path.join(baseDir, rel) : baseDir;
  for (const dirent of fs.readdirSync(fullDir, { withFileTypes: true })) {
    const childRel = rel ? `${rel}/${dirent.name}` : dirent.name;
    if (shouldIgnore(childRel, dirent)) continue;
    const absPath = path.join(baseDir, childRel);
    if (dirent.isDirectory()) {
      results.push(...collectFiles(baseDir, shouldIgnore, childRel));
    } else if (dirent.isFile()) {
      results.push({ name: childRel, absPath });
    }
  }
  return results;
}

const SOURCE_IGNORE_TOP = new Set(['.git', 'node_modules', 'dist', 'release', '.vscode', '.idea']);
function ignoreSource(rel, dirent) {
  const top = rel.split('/')[0];
  if (SOURCE_IGNORE_TOP.has(top)) return true;
  if (dirent.name === '.DS_Store' || dirent.name === 'Thumbs.db') return true;
  if (dirent.name.startsWith('.env') || dirent.name.endsWith('.log')) return true;
  if (dirent.name.endsWith('~') || dirent.name.endsWith('.swp')) return true;
  return false;
}

function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function main() {
  for (const target of ['chrome', 'firefox']) {
    const manifestPath = path.join(projectRoot, 'dist', target, 'manifest.json');
    if (!fs.existsSync(manifestPath)) {
      throw new Error(`Missing dist/${target}/manifest.json. Run "npm run build:all" first.`);
    }
  }

  fs.mkdirSync(releaseDir, { recursive: true });

  const archives = [
    {
      label: 'Chrome Web Store',
      out: path.join(releaseDir, `skiplazier-${version}-chrome.zip`),
      entries: collectFiles(path.join(projectRoot, 'dist', 'chrome')),
    },
    {
      label: 'Firefox Add-ons (AMO)',
      out: path.join(releaseDir, `skiplazier-${version}-firefox.zip`),
      entries: collectFiles(path.join(projectRoot, 'dist', 'firefox')),
    },
    {
      label: 'AMO Source Code',
      out: path.join(releaseDir, `skiplazier-${version}-source.zip`),
      entries: collectFiles(projectRoot, ignoreSource),
    },
  ];

  console.log(`\n📦 Packaging SkipLazier v${version}...\n`);
  for (const { label, out, entries } of archives) {
    writeZip(out, entries);
    const size = formatSize(fs.statSync(out).size);
    const relOut = path.relative(projectRoot, out);
    console.log(`✅ ${label}: ${relOut} (${size}, ${entries.length} files)`);
  }
  console.log('');
}

main();
