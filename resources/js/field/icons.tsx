import type { ReactNode } from 'react';

const P: Record<string, ReactNode> = {
    no_power: <><path d="M9 4v5M15 4v5" /><path d="M6.500 9h11v2.500a5.500 5.500 0 0 1-5.500 5.500 5.500 5.500 0 0 1-5.500-5.500z" /><path d="M12 17v4M3 3l18 18" /></>,
    alarm: <><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z" /><path d="M10 21h4M3 8.500A8 8 0 0 1 5.500 4M21 8.500A8 8 0 0 0 18.500 4" /></>,
    overheating: <><path d="M10 14.500V5a2.500 2.500 0 0 1 5 0v9.500a4 4 0 1 1-5 0z" /><path d="M12.500 9v8.500M18.500 5H21M18.500 9H21" /></>,
    leak: <><path d="M12 3.500c3.500 4.500 5.500 7.500 5.500 10.500a5.500 5.500 0 0 1-11 0c0-3 2-6 5.500-10.500z" /><path d="M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500" /></>,
    broken: <><path d="M4 5h16v14H4z" /><path d="M13 5l-3 5 4 3-3 6" /></>,
    not_cold: <><path d="M12 3v18M4.500 7.500l15 9M19.500 7.500l-15 9" /><path d="M3 21L21 3" /></>,
    no_image: <><path d="M3.500 5h17v12h-17zM9 21h6M12 17v4" /><path d="M9 8.500l6 5M15 8.500l-6 5" /></>,
    other: <><circle cx="12" cy="12" r="9" /><path d="M8 12h.01M12 12h.01M16 12h.01" strokeWidth="3" /></>,
    camera: <><path d="M4 8h3.500L9 5.500h6L16.500 8H20v11H4z" /><circle cx="12" cy="13" r="3.500" /></>,
    back: <path d="M14.500 5.500L8 12l6.500 6.500" />,
    next: <path d="M9.500 5.500L16 12l-6.500 6.500" />,
    check: <path d="M4.500 12.500l5 5 10-11" />,
    phone: <><rect x="6.500" y="2.500" width="11" height="19" rx="2.500" /><path d="M11 18.500h2" /></>,
    sending: <><path d="M12 19V5M6 11l6-6 6 6" /></>,
    warn: <><path d="M12 4l9 16H3z" /><path d="M12 10v4.500M12 17.500h.01" /></>,
    scan: <><path d="M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M4 12h16" /></>,
    clock: <><circle cx="12" cy="12" r="8.500" /><path d="M12 7v5l3.500 2" /></>,
    off: <><path d="M3 3l18 18M8.500 15a5 5 0 0 1 7 0M5 11.500a10 10 0 0 1 5-2.700M14 8.800a10 10 0 0 1 5 2.700M12 19h.01" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4.500 20.500c0-4 3-6.500 7.500-6.500s7.500 2.500 7.500 6.500" /></>,
    close: <path d="M6 6l12 12M18 6L6 18" />,
    note: <><path d="M5 4h14v16H5z" /><path d="M8.500 9h7M8.500 13h7M8.500 17h4" /></>,
    part: <><circle cx="12" cy="12" r="3" /><path d="M12 3l1.500 3h-3zM12 21l1.500-3h-3zM3 12l3-1.500v3zM21 12l-3-1.500v3z" /><circle cx="12" cy="12" r="6.500" /></>,
    bell: <><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z" /><path d="M10 21h4" /></>,
};

export function Icon({ name, size = 24, className = '' }: { name: string; size?: number; className?: string }) {
    return <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name] ?? P.other}</svg>;
}
