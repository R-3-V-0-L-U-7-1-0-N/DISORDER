import fs from 'fs';
import path from 'path';

const OUT_DIR = 'audit-bundles';
fs.mkdirSync(OUT_DIR, { recursive: true });

function walk(dir, filterFn = () => true) {
  if (!fs.existsSync(dir)) return [];
  let results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (['__tests__', 'node_modules', 'dist', 'android', 'release'].includes(entry.name)) continue;
      results = results.concat(walk(full, filterFn));
    } else if (/\.(ts|tsx|js|json|yaml|css|html)$/.test(entry.name) && filterFn(full)) {
      results.push(full);
    }
  }
  return results;
}

function pack(outName, files) {
  const unique = [...new Set(files)].filter((f) => fs.existsSync(f));
  const content = unique
    .map((f) => `\n// ==================== FILE: ${f.replace(/\\/g, '/')} ====================\n${fs.readFileSync(f, 'utf8')}`)
    .join('\n');
  const outPath = path.join(OUT_DIR, outName);
  fs.writeFileSync(outPath, content, 'utf8');
  console.log(`${outName}: ${unique.length} files (${(content.length / 1024).toFixed(1)} KB)`);
}

// 1. السيرفر والإعدادات
pack('01-server-and-config.txt', [
  'package.json',
  'render.yaml',
  'capacitor.config.json',
  'index.html',
  '.env.example',
  ...walk('server'),
]);

// 2. المحرك: النواة والاقتصاد والبنوك والأصول
const engineFiles = walk('src/engine');
const isEconomyOrCore = (f) =>
  /(types|prng|mathGuards|turn|dayAdvancer|market|bulkMarket|economy|elastic|bank|loan|asset|monopoly|ledger|reputation|victory|roomGovernance|rivalSync)\.ts$/i.test(f);

pack('02-engine-core-economy.txt', engineFiles.filter(isEconomyOrCore));

// 3. المحرك: الحروب والمافيا والقانون والأحداث
pack('03-engine-warfare-world.txt', engineFiles.filter((f) => !isEconomyOrCore(f)));

// 4. الواجهة الرئيسية والـ Hooks
const compFiles = walk('src/components');
const isCoreTab = (f) =>
  /(TopBar|MarketTab|CouncilTab|GangTab|AssetsTab|LawEnforcementTab|TravelTab|BankFrontTab|MainMenu|MobileBottomNav|navTabs|bank[\\/]|mafia[\\/])/.test(f);

pack('04-ui-core-and-hooks.txt', [
  'src/main.tsx',
  'src/App.tsx',
  ...walk('src/hooks'),
  ...walk('src/context'),
  ...compFiles.filter(isCoreTab),
]);

// 5. باقي النوافذ المنبثقة (Modals) + بيانات توازن اللعبة الأساسية
pack('05-ui-modals-and-data.txt', [
  ...compFiles.filter((f) => !isCoreTab(f)),
  ...walk('src/data', (f) => !/(updates|codex|legal)\.ts$/i.test(f)),
]);