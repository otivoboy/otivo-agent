export const WEB_EXCLUDED_DIRS = new Set([
  'node_modules',
  '.git',
  'dist',
  'android',
  '.playwright-cli',
  '.aistudio',
  '.tempmediaStorage',
  'aistudio',
]);

export function shouldIncludeInWebArchive(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized) return false;

  const segments = normalized.split('/');
  const fileName = segments[segments.length - 1];

  // Exclude generated, VCS, native Android, and user-uploaded attachment folders.
  for (const seg of segments.slice(0, -1)) {
    if (WEB_EXCLUDED_DIRS.has(seg)) return false;
  }

  // Never package real secret env files — only .env.example is safe to include.
  if (fileName.startsWith('.env') && fileName !== '.env.example') return false;
  if (fileName.endsWith('.log') || fileName === '.DS_Store') return false;
  if (fileName.endsWith('.test.ts') || fileName.endsWith('.test.tsx')) return false;
  if (fileName.endsWith('.zip')) return false;

  return true;
}

export function shouldIncludeInAndroidArchive(relativePath: string): boolean {
  const normalized = relativePath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized) return false;

  const segments = normalized.split('/');
  const fileName = segments[segments.length - 1];

  for (const seg of segments.slice(0, -1)) {
    if (seg === '.gradle' || seg === 'build' || seg === '.idea' || seg === '.git') return false;
  }

  if (fileName.startsWith('.env') && fileName !== '.env.example') return false;
  if (fileName === 'local.properties' || fileName === '.DS_Store') return false;

  return true;
}
