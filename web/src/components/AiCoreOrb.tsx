import { useEffect, useRef } from 'react';
import { AgentStatus } from '../core/agentProtocol';

interface AiCoreOrbProps {
  status: AgentStatus;
  amplitude: number;
  onClick: () => void;
  size?: number;
}

const STATUS_COLOR: Record<AgentStatus, string> = {
  idle: '#00F0FF',
  listening: '#10B981',
  thinking: '#F59E0B',
  acting: '#00F0FF',
  awaiting_confirmation: '#F59E0B',
  done: '#10B981',
  error: '#EF4444',
};

export function AiCoreOrb({ status, amplitude, onClick, size = 216 }: AiCoreOrbProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const statusRef = useRef(status);
  const amplitudeRef = useRef(amplitude);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    amplitudeRef.current = amplitude;
  }, [amplitude]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    let rafId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      const t = reducedMotion ? 0 : (now - start) / 1000;
      const currentStatus = statusRef.current;
      const amp = amplitudeRef.current;
      const primary = STATUS_COLOR[currentStatus];
      const cx = size / 2;
      const cy = size / 2;
      const baseR = size * 0.25;

      const isFast = currentStatus === 'thinking' || currentStatus === 'acting';
      const breath = 0.94 + Math.sin(t * (isFast ? 3.8 : 1.7)) * 0.055;
      const speed = isFast ? 2.1 : currentStatus === 'listening' ? 1.3 : 0.45;

      ctx.clearRect(0, 0, size, size);

      // Ambient halo
      const halo = ctx.createRadialGradient(cx, cy, baseR * 0.4, cx, cy, baseR * 2.1 * breath);
      halo.addColorStop(0, `${primary}44`);
      halo.addColorStop(0.55, '#7C3AED20');
      halo.addColorStop(1, 'rgba(9, 11, 16, 0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 2.1 * breath, 0, Math.PI * 2);
      ctx.fill();

      // Waveform rings while listening
      if (currentStatus === 'listening') {
        const boost = 1 + Math.min(1, Math.max(0, amp)) * 0.35;
        for (let i = 0; i < 3; i++) {
          const p = (t * 0.85 + i * 0.33) % 1;
          ctx.strokeStyle = `${primary}${Math.round((1 - p) * 140)
            .toString(16)
            .padStart(2, '0')}`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, baseR * (1.12 + p * 0.92) * boost, 0, Math.PI * 2);
          ctx.stroke();
        }
      }

      // Outer subtle track ring
      ctx.strokeStyle = 'rgba(255,255,255,0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * 1.48, 0, Math.PI * 2);
      ctx.stroke();

      // Primary orbital arc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(t * speed);
      ctx.strokeStyle = primary;
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 1.48, 0, Math.PI * 0.48);
      ctx.stroke();
      ctx.restore();

      // Secondary counter-rotating violet arc
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(-t * speed * 0.8 + 2.1);
      ctx.strokeStyle = '#7C3AEDCC';
      ctx.lineWidth = 2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, baseR * 1.7, 0, Math.PI * 0.56);
      ctx.stroke();
      ctx.restore();

      // Orbiting particles
      for (let i = 0; i < 8; i++) {
        const angle = t * speed * 0.9 + (i * Math.PI * 2) / 8;
        const r = baseR * (i % 2 === 0 ? 1.48 : 1.7);
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;
        ctx.fillStyle = i % 2 === 0 ? primary : '#7C3AED';
        ctx.beginPath();
        ctx.arc(px, py, i % 2 === 0 ? 2.4 : 1.8, 0, Math.PI * 2);
        ctx.fill();
      }

      // Morphing core sphere
      const coreR = baseR * breath * (1 + (currentStatus === 'listening' ? amp * 0.12 : 0));
      const coreGrad = ctx.createRadialGradient(
        cx - coreR * 0.28,
        cy - coreR * 0.3,
        coreR * 0.08,
        cx,
        cy,
        coreR * 1.2
      );
      coreGrad.addColorStop(0, '#FFFFFFE6');
      coreGrad.addColorStop(0.28, primary);
      coreGrad.addColorStop(0.72, '#7C3AED');
      coreGrad.addColorStop(1, '#0E121B');
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.fill();

      // Crisp inner highlight ring
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, coreR, 0, Math.PI * 2);
      ctx.stroke();

      if (!reducedMotion) {
        rafId = requestAnimationFrame(draw);
      }
    };

    rafId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(rafId);
  }, [size]);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={status === 'listening' ? 'Stop voice listening' : 'Tap to speak command'}
      data-testid="ai-core-orb"
      className="group relative flex items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00F0FF]/70 transition-transform duration-150 active:scale-[0.97]"
      style={{ width: size, height: size }}
    >
      <canvas ref={canvasRef} style={{ width: size, height: size }} className="block" />
      <span className="pointer-events-none absolute inset-x-0 bottom-1 text-center text-[11px] font-medium tracking-wide text-[#8B95A5] opacity-0 transition-opacity duration-200 group-hover:opacity-100">
        {status === 'listening' ? 'Listening · tap to stop' : 'Tap to speak'}
      </span>
    </button>
  );
}
