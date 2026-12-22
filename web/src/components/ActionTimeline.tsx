import { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { ActionLogEntry } from '../core/agentProtocol';

interface ActionTimelineProps {
  entries: ActionLogEntry[];
}

export function ActionTimeline({ entries }: ActionTimelineProps) {
  const [expanded, setExpanded] = useState(true);

  return (
    <section
      aria-label="Live action timeline"
      className="rounded-2xl border border-[#1F2937] bg-[#121620]"
    >
      <button
        type="button"
        onClick={() => setExpanded((prev) => !prev)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between px-4 py-3 text-left transition-colors hover:bg-white/[0.02] rounded-t-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#00F0FF]/60"
      >
        <span className="flex items-center gap-2 text-sm font-semibold text-[#E5E9F0]">
          <span>Action Timeline</span>
          <span className="text-xs font-normal text-[#8B95A5] tabular-nums">
            · {entries.length} {entries.length === 1 ? 'step' : 'steps'}
          </span>
        </span>
        {expanded ? (
          <ChevronUp className="h-4 w-4 text-[#8B95A5]" />
        ) : (
          <ChevronDown className="h-4 w-4 text-[#8B95A5]" />
        )}
      </button>

      {expanded && (
        <div className="border-t border-[#1F2937] px-4 py-3 max-h-[260px] overflow-y-auto">
          {entries.length === 0 ? (
            <p className="py-2 text-xs leading-relaxed text-[#8B95A5]">
              Enter a goal or tap a quick suggestion to watch the Observe → Plan → Act loop move the virtual cursor across the screen.
            </p>
          ) : (
            <ol className="space-y-2.5">
              {entries.map((entry) => (
                <li
                  key={entry.id}
                  className="otivo-slide-in flex items-start justify-between gap-3 border-b border-[#1F2937]/70 pb-2.5 last:border-b-0 last:pb-0"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[11px] font-medium text-[#00F0FF] tabular-nums shrink-0">
                        {String(entry.step).padStart(2, '0')}.
                      </span>
                      <span className="text-[13px] font-medium text-[#E5E9F0] truncate">
                        {entry.title}
                      </span>
                    </div>
                    {entry.screenSummary && (
                      <p className="mt-1 pl-6 text-[11px] leading-relaxed text-[#94A3B8]">
                        Screen: {entry.screenSummary}
                      </p>
                    )}
                    {entry.verificationNote && (
                      <p
                        className={`mt-0.5 pl-6 text-[11px] leading-relaxed ${
                          entry.onTrack === false ? 'text-[#F59E0B]' : 'text-[#10B981]'
                        }`}
                      >
                        {entry.onTrack === false ? 'Course-correcting: ' : 'Verified: '}
                        {entry.verificationNote}
                      </p>
                    )}
                    {entry.thought && (
                      <p className="mt-0.5 pl-6 text-xs leading-relaxed text-[#8B95A5]">
                        {entry.thought}
                      </p>
                    )}
                    <div className="mt-1 flex flex-wrap items-center gap-2 pl-6 text-[11px] text-[#6B7688] tabular-nums">
                      <span>{entry.action}</span>
                      {entry.usedVision && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#00F0FF]/80">Vision</span>
                        </>
                      )}
                      <span aria-hidden="true">·</span>
                      <span>{entry.timestamp}</span>
                      {entry.status === 'error' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#EF4444]">Error</span>
                        </>
                      )}
                      {entry.status === 'cancelled' && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="text-[#F59E0B]">Cancelled</span>
                        </>
                      )}
                    </div>
                  </div>
                  {entry.coordinates && (
                    <span className="shrink-0 font-mono text-[11px] text-[#00F0FF] tabular-nums">
                      {entry.coordinates}
                    </span>
                  )}
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </section>
  );
}
