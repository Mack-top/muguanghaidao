import React, { useEffect, useRef, useState, type ButtonHTMLAttributes, type ComponentType, type ReactNode } from 'react';
import { Bomb, ChevronDown, Coins, Compass, Crown, Gem, HeartPulse, LoaderCircle, Swords, Trees, Waves, Wine } from 'lucide-react';
import type { Notice, ResourceKey, Rarity, Role } from '../game/types';

type IconComp = ComponentType<{ className?: string; strokeWidth?: number }>;
type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'dark';

const VARIANTS: Record<Variant, string> = {
  primary: 'bg-accent text-accent-ink hover:brightness-105 shadow-sm',
  secondary: 'border border-line bg-surface text-ink hover:border-line-strong hover:bg-sunken',
  ghost: 'text-ink-2 hover:bg-sunken hover:text-ink',
  danger: 'border border-danger/30 bg-danger-soft text-danger-text hover:bg-danger/20',
  dark: 'border border-[#2c3f58] bg-[#16263a] text-view-ink hover:bg-[#1f3350]',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  ...rest
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: Variant; size?: 'sm' | 'md' }) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-lg font-semibold transition-[background-color,border-color,color,transform] duration-150 active:scale-[0.98] disabled:opacity-45 disabled:active:scale-100 ${
        size === 'sm' ? 'h-8 px-3 text-xs' : 'h-9 px-3.5 text-sm'
      } ${VARIANTS[variant]} ${className}`}
      {...rest}
    />
  );
}

export const RESOURCE_ICON: Record<ResourceKey, IconComp> = { gold: Coins, crystal: Gem, rum: Wine, timber: Trees };
export const ROLE_ICON: Record<Role, IconComp> = {
  captain: Crown,
  gunner: Bomb,
  navigator: Compass,
  warlock: Waves,
  duelist: Swords,
  surgeon: HeartPulse,
};

const RARITY_BG: Record<Rarity, string> = {
  UR: 'bg-accent text-accent-ink',
  SSR: 'bg-sea text-white',
  SR: 'bg-ink-3 text-white',
};

export function PirateBadge({ role, rarity, size = 'md' }: { role: Role; rarity: Rarity; size?: 'md' | 'lg' }) {
  const Icon = ROLE_ICON[role];
  return (
    <div
      className={`flex shrink-0 items-center justify-center ${size === 'lg' ? 'h-14 w-14 rounded-xl' : 'h-10 w-10 rounded-lg'} ${RARITY_BG[rarity]}`}
      aria-hidden="true"
    >
      <Icon className={size === 'lg' ? 'h-7 w-7' : 'h-5 w-5'} strokeWidth={1.9} />
    </div>
  );
}

export function RarityTag({ rarity }: { rarity: Rarity }) {
  return <span className={`rounded px-1.5 py-0.5 text-xs font-bold tracking-wide ${RARITY_BG[rarity]}`}>{rarity}</span>;
}

export function ResourceChip({ k, label, value }: { k: ResourceKey; label: string; value: number }) {
  const Icon = RESOURCE_ICON[k];
  return (
    <div className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-line bg-surface px-2.5 text-sm">
      <Icon className="h-4 w-4 text-accent-text" />
      <span className="text-ink-3">{label}</span>
      <span className="tnum font-semibold text-ink">{value.toLocaleString()}</span>
    </div>
  );
}

export function Card({ className = '', children }: { className?: string; children: ReactNode }) {
  return <div className={`rounded-xl border border-line bg-surface p-4 ${className}`}>{children}</div>;
}

export function Spinner({ className = 'h-4 w-4' }: { className?: string }) {
  return <LoaderCircle className={`animate-spin ${className}`} />;
}

export function Toast({ notice }: { notice: Notice | null }) {
  if (!notice) return null;
  const tone =
    notice.tone === 'ok'
      ? 'border-ok/40 bg-ok-soft text-ok-text'
      : notice.tone === 'warn'
        ? 'border-danger/40 bg-danger-soft text-danger-text'
        : 'border-line-strong bg-surface text-ink';
  return (
    <div
      role="status"
      className={`anim-rise pointer-events-none fixed bottom-6 left-1/2 z-50 w-[min(92vw,560px)] -translate-x-1/2 rounded-xl border px-4 py-2.5 text-center text-sm font-medium shadow-lg ${tone}`}
    >
      {notice.text}
    </div>
  );
}

export function ConfirmDialog({
  title,
  body,
  confirmLabel = '确认',
  danger,
  onConfirm,
  onCancel,
}: {
  title: string;
  body: ReactNode;
  confirmLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        className="anim-rise w-full max-w-md rounded-xl border border-line bg-surface p-5 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="text-base font-bold text-ink">{title}</h3>
        <p className="mt-2 text-sm leading-relaxed text-ink-2">{body}</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="secondary" onClick={onCancel}>
            取消
          </Button>
          <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}

export interface DropdownItem {
  value: string;
  label: string;
}

export function Dropdown({
  value,
  items,
  onSelect,
  className = '',
  ariaLabel,
}: {
  value: string;
  items: DropdownItem[];
  onSelect: (value: string) => void;
  className?: string;
  ariaLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const current = items.find((i) => i.value === value);
  return (
    <div ref={ref} className={`relative ${className}`}>
      <button
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-label={ariaLabel}
        onClick={() => setOpen((o) => !o)}
        className="inline-flex h-9 w-full items-center justify-between gap-2 rounded-lg border border-line bg-surface px-3 text-sm text-ink hover:border-line-strong"
      >
        <span className="truncate">{current?.label ?? value}</span>
        <ChevronDown className="h-4 w-4 shrink-0 text-ink-3" />
      </button>
      {open && (
        <ul role="listbox" className="anim-rise absolute left-0 right-0 z-40 mt-1 max-h-64 overflow-auto rounded-lg border border-line bg-surface p-1 shadow-xl">
          {items.map((i) => (
            <li key={i.value}>
              <button
                type="button"
                role="option"
                aria-selected={i.value === value}
                onClick={() => {
                  onSelect(i.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center rounded-md px-2.5 py-1.5 text-left text-sm ${
                  i.value === value ? 'bg-accent-soft text-accent-text' : 'text-ink hover:bg-sunken'
                }`}
              >
                {i.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export class ErrorBoundary extends React.Component<{ children: ReactNode; label?: string }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="mx-auto my-10 max-w-lg rounded-xl border border-danger/40 bg-danger-soft p-6 text-danger-text">
        <h2 className="text-base font-bold">{this.props.label ?? '此区域'}运行出错</h2>
        <p className="mt-1 text-sm">{this.state.error.message}</p>
        <div className="mt-4 flex gap-2">
          <Button onClick={() => this.setState({ error: null })}>重试</Button>
          <Button variant="secondary" onClick={() => window.location.reload()}>
            重新加载页面
          </Button>
        </div>
      </div>
    );
  }
}

/** 剪贴板兜底：非安全上下文或未聚焦时退回到 execCommand */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall through */
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
}

export function downloadText(filename: string, text: string): void {
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
