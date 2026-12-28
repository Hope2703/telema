import { Icon } from '@/field/icons';
import { useEffect, useId, useRef, useState } from 'react';
import type { Option } from '../types';

type Props = { label: string; value: string; options: Option[]; onChange: (value: string) => void; placeholder?: string; hideLabel?: boolean; error?: string; className?: string };

/** Liste de choix maison : même dessin partout, clavier complet, annoncée par les lecteurs d'écran. */
export function Select({ label, value, options, onChange, placeholder = 'Choisir', hideLabel, error, className = '' }: Props) {
    const id = useId();
    const [open, setOpen] = useState(false);
    const [at, setAt] = useState(0);
    const root = useRef<HTMLDivElement>(null);
    const list = useRef<HTMLUListElement>(null);
    const typed = useRef({ text: '', time: 0 });
    const current = options.find((o) => o.value === value);

    useEffect(() => {
        if (!open) return;
        const close = (e: PointerEvent) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
        document.addEventListener('pointerdown', close);
        return () => document.removeEventListener('pointerdown', close);
    }, [open]);
    useEffect(() => { if (open) list.current?.children[at]?.scrollIntoView({ block: 'nearest' }); }, [open, at]);

    const show = () => { setAt(Math.max(0, options.findIndex((o) => o.value === value))); setOpen(true); };
    const pick = (i: number) => { const o = options[i]; if (o) onChange(o.value); setOpen(false); };

    const onKey = (e: React.KeyboardEvent) => {
        const last = options.length - 1;
        if (!open && ['ArrowDown', 'ArrowUp', 'Enter', ' '].includes(e.key)) { e.preventDefault(); show(); return; }
        if (open) {
            if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); setOpen(false); return; }
            if (e.key === 'Tab') { pick(at); return; }
            if (e.key === 'Enter' || (e.key === ' ' && Date.now() - typed.current.time > 600)) { e.preventDefault(); pick(at); return; }
            const move = { ArrowDown: Math.min(last, at + 1), ArrowUp: Math.max(0, at - 1), Home: 0, End: last }[e.key];
            if (move !== undefined) { e.preventDefault(); setAt(move); return; }
        }
        if (e.key.length === 1 && !e.ctrlKey && !e.metaKey) {
            // Taper les premières lettres saute au bon choix.
            const t = typed.current;
            t.text = Date.now() - t.time > 600 ? e.key : t.text + e.key;
            t.time = Date.now();
            const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
            const hit = options.findIndex((o) => plain(o.label).startsWith(plain(t.text)));
            if (hit >= 0) { if (!open) setOpen(true); setAt(hit); }
        }
    };

    return (
        <div ref={root} className={`relative ${className}`}>
            <span id={`${id}-l`} className={hideLabel ? 'sr-only' : 'mb-1 block font-bold'}>{label}</span>
            <button type="button" role="combobox" aria-haspopup="listbox" aria-expanded={open} aria-controls={`${id}-list`} aria-labelledby={`${id}-l ${id}-v`} aria-activedescendant={open ? `${id}-${at}` : undefined} aria-invalid={!!error}
                onClick={() => (open ? setOpen(false) : show())} onKeyDown={onKey} className="field flex items-center justify-between gap-2 text-left">
                <span id={`${id}-v`} className={`truncate ${current ? '' : 'text-mute'}`}>{current?.label ?? placeholder}</span>
                <svg viewBox="0 0 16 16" width="16" height="16" className={`shrink-0 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} aria-hidden="true"><path d="M3.500 6l4.500 4.500L12.500 6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
            </button>
            {open && (
                <ul ref={list} id={`${id}-list`} role="listbox" aria-labelledby={`${id}-l`} className="enter panel absolute top-full left-0 z-40 mt-1 max-h-72 w-full min-w-52 overflow-y-auto border-edge p-1 shadow-[0_10px_28px_-12px_rgb(20_33_27/0.35)]">
                    {options.map((o, i) => (
                        <li key={o.value} id={`${id}-${i}`} role="option" aria-selected={o.value === value} onPointerMove={() => setAt(i)} onClick={() => pick(i)} className={`flex min-h-11 cursor-pointer items-center justify-between gap-3 rounded-lg px-3 py-1.5 ${i === at ? 'bg-up-wash' : ''} ${o.value === value ? 'font-bold' : ''}`}>
                            <span>{o.label}{o.hint && <span className="ml-2 text-sm font-normal text-mute">{o.hint}</span>}</span>{o.value === value && <Icon name="check" size={18} className="text-up" />}
                        </li>
                    ))}
                </ul>
            )}
            {error && <p className="mt-1 text-sm font-bold text-down">{error}</p>}
        </div>
    );
}
