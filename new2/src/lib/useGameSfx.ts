"use client";

import { useCallback, useRef } from "react";

type SfxKind = "click" | "reward" | "error" | "open";

/**
 * 轻量 WebAudio 音效 Hook（零音频资源依赖）。
 * click: 短促 UI 触感音；reward: 上行琶音；error: 低沉双音；open: 面板展开滑音。
 */
export function useGameSfx(enabled: boolean) {
  const ctxRef = useRef<AudioContext | null>(null);

  return useCallback(
    (kind: SfxKind) => {
      if (!enabled || typeof window === "undefined") return;
      try {
        const Ctor =
          window.AudioContext ??
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!Ctor) return;
        if (!ctxRef.current) ctxRef.current = new Ctor();
        const ctx = ctxRef.current;
        if (ctx.state === "suspended") void ctx.resume();

        const now = ctx.currentTime;
        const sequences: Record<SfxKind, number[]> = {
          click: [660],
          open: [440, 660],
          reward: [523.25, 659.25, 783.99, 1046.5],
          error: [233.08, 174.61],
        };
        const notes = sequences[kind];
        const step = kind === "reward" ? 0.07 : 0.05;

        notes.forEach((freq, i) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = kind === "error" ? "sawtooth" : "triangle";
          osc.frequency.value = freq;
          const t0 = now + i * step;
          gain.gain.setValueAtTime(0.0001, t0);
          gain.gain.exponentialRampToValueAtTime(0.11, t0 + 0.02);
          gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.18);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(t0);
          osc.stop(t0 + 0.2);
        });
      } catch {
        /* 静默失败：音效不可用不影响玩法 */
      }
    },
    [enabled]
  );
}
