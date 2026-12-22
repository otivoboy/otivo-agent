import { useMemo, useState } from 'react';
import { Check, Copy, Download, FileCode2, FolderOpen } from 'lucide-react';

export interface AndroidSourceFile {
  path: string;
  content: string;
  language: string;
}

interface AndroidCodeViewProps {
  files: AndroidSourceFile[];
  loading: boolean;
  error: string | null;
  onDownloadAndroidZip: () => void;
  onDownloadWebZip: () => void;
}

export function AndroidCodeView({
  files,
  loading,
  error,
  onDownloadAndroidZip,
  onDownloadWebZip,
}: AndroidCodeViewProps) {
  const [selectedPath, setSelectedPath] = useState<string>(
    'app/src/main/java/com/otivo/agent/service/AgentAccessibilityService.kt'
  );
  const [query, setQuery] = useState('');
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return files;
    return files.filter((f) => f.path.toLowerCase().includes(q));
  }, [files, query]);

  const activeFile = useMemo(() => {
    return (
      files.find((f) => f.path === selectedPath) ||
      filteredFiles[0] ||
      files[0] ||
      null
    );
  }, [files, filteredFiles, selectedPath]);

  const handleCopy = async () => {
    if (!activeFile) return;
    await navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 border-b border-[#1F2937] pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#F1F5F9]">
            Native Android Project
          </h1>
          <p className="mt-1 text-sm text-[#8B95A5]">
            Kotlin + Jetpack Compose (Material 3) source for Android Studio · {files.length} files
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={onDownloadWebZip}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F2937] bg-[#181D2B] px-3.5 py-2 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#00F0FF]/50 hover:text-[#00F0FF] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Web App ZIP</span>
          </button>
          <button
            type="button"
            onClick={onDownloadAndroidZip}
            disabled={files.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#1F2937] bg-[#181D2B] px-3.5 py-2 text-xs font-medium text-[#E5E9F0] transition-colors hover:border-[#10B981]/50 hover:text-[#10B981] disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Android Studio ZIP ({files.length})</span>
          </button>
        </div>
      </div>

      <p className="rounded-xl border border-[#1F2937] bg-[#121620] px-4 py-3 text-xs leading-relaxed text-[#8B95A5]">
        Using a web-to-APK builder like OTIVOStudioBench? Export <strong className="font-medium text-[#E5E9F0]">Web App ZIP</strong> (contains <code className="font-mono text-[#00F0FF]">index.html</code> and <code className="font-mono text-[#00F0FF]">package.json</code> at the root). Open <strong className="font-medium text-[#E5E9F0]">Android Studio ZIP</strong> in Android Studio to build the native AccessibilityService and floating cursor overlay APK.
      </p>

      {loading && (
        <div className="rounded-2xl border border-[#1F2937] bg-[#121620] p-8 text-center text-sm text-[#8B95A5]">
          Loading Android source tree...
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-5 text-sm text-[#FCA5A5]">
          {error}
        </div>
      )}

      {!loading && !error && (
        <div className="grid gap-4 lg:grid-cols-[310px_minmax(0,1fr)]">
          {/* File tree */}
          <aside className="flex max-h-[620px] flex-col rounded-2xl border border-[#1F2937] bg-[#121620]">
            <div className="border-b border-[#1F2937] p-3">
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files..."
                aria-label="Filter Android source files"
                className="w-full rounded-lg border border-[#1F2937] bg-[#0D111A] px-3 py-1.5 text-xs text-[#E5E9F0] placeholder:text-[#6B7688] focus:border-[#00F0FF] focus:outline-none"
              />
            </div>
            <div className="overflow-y-auto p-2 space-y-0.5">
              {filteredFiles.map((file) => {
                const fileName = file.path.split('/').pop() || file.path;
                const folder = file.path.includes('/')
                  ? file.path.slice(0, file.path.lastIndexOf('/'))
                  : '';
                const active = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`flex w-full items-start gap-2 rounded-lg px-2.5 py-2 text-left transition-colors ${
                      active
                        ? 'bg-[#00F0FF]/12 text-[#00F0FF]'
                        : 'text-[#CBD5E1] hover:bg-white/[0.03]'
                    }`}
                  >
                    <FileCode2 className="mt-0.5 h-3.5 w-3.5 shrink-0 opacity-80" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-xs font-medium">{fileName}</span>
                      {folder && (
                        <span className="block truncate font-mono text-[10px] text-[#6B7688]">
                          {folder}
                        </span>
                      )}
                    </span>
                  </button>
                );
              })}
              {filteredFiles.length === 0 && (
                <div className="px-3 py-6 text-center text-xs text-[#8B95A5]">
                  No files match "{query}".
                </div>
              )}
            </div>
          </aside>

          {/* Code preview */}
          <div className="flex max-h-[620px] min-w-0 flex-col rounded-2xl border border-[#1F2937] bg-[#121620]">
            <div className="flex items-center justify-between gap-3 border-b border-[#1F2937] px-4 py-2.5">
              <div className="flex min-w-0 items-center gap-2 text-xs text-[#CBD5E1]">
                <FolderOpen className="h-3.5 w-3.5 shrink-0 text-[#00F0FF]" />
                <span className="truncate font-mono">{activeFile?.path || 'No file selected'}</span>
              </div>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!activeFile}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#1F2937] bg-[#181D2B] px-3 py-1.5 text-[11px] font-medium text-[#E5E9F0] transition-colors hover:border-[#00F0FF]/50 whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-[#10B981]" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
            </div>
            <pre className="overflow-auto p-4 font-mono text-[12px] leading-relaxed text-[#D8DEE9]">
              <code>{activeFile?.content || ''}</code>
            </pre>
          </div>
        </div>
      )}
    </div>
  );
}
