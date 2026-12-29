import type { ReactNode } from 'react';

// Icônes du menu. À part de celles du terrain, pour ne pas alourdir la page de signalement.
const P: Record<string, ReactNode> = {
    home: <><path d="M4 11l8-7 8 7v9H4z" /><path d="M10 20v-6h4v6" /></>,
    map: <><path d="M9 4L3.500 6.500v13L9 17l6 3 5.500-2.500v-13L15 7z" /><path d="M9 4v13M15 7v13" /></>,
    fault: <><path d="M12 4l9 16H3z" /><path d="M12 10v4.500M12 17.500h.01" /></>,
    machine: <><rect x="4" y="4" width="16" height="11" rx="2" /><path d="M7 10h2.500l1.500-3 2 5 1.500-2H17M12 15v5M8 20h8" /></>,
    calendar: <><rect x="4" y="5.500" width="16" height="14.500" rx="2" /><path d="M4 10h16M8.500 3v4M15.500 3v4M9 15l2 2 4-4" /></>,
    alert: <><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 2h-15z" /><path d="M10 21h4M3 8.500A8 8 0 0 1 5.500 4M21 8.500A8 8 0 0 0 18.500 4" /></>,
    label: <><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4z" /><path d="M14 14h2.500v2.500M20 14v6h-6v-1M17.500 17.500h.01" /></>,
    report: <><path d="M4 20V4M4 20h16" /><path d="M8.500 16v-4M13 16V7M17.500 16v-6.500" /></>,
    users: <><circle cx="9" cy="8.500" r="3.500" /><path d="M3 20c0-3.500 2.500-5.500 6-5.500s6 2 6 5.500M15.500 5.300a3.500 3.500 0 0 1 0 6.400M17.500 14.800c2.200.700 3.500 2.500 3.500 5.200" /></>,
    hospital: <><path d="M5 20.500V5h14v15.500M3 20.500h18" /><path d="M12 8v5M9.500 10.500h5M10 20.500v-4h4v4" /></>,
    settings: <><path d="M4 7h9M17 7h3M4 17h3M11 17h9" /><circle cx="15" cy="7" r="2" /><circle cx="9" cy="17" r="2" /></>,
    api: <path d="M8.500 7L3.500 12l5 5M15.500 7l5 5-5 5M13.500 5l-3 14" />,
    help: <><circle cx="12" cy="12" r="9" /><path d="M9.500 9.500a2.500 2.500 0 1 1 3.700 2.200c-.800.500-1.200 1-1.200 1.900M12 17h.01" /></>,
    user: <><circle cx="12" cy="8" r="4" /><path d="M4.500 20.500c0-4 3-6.500 7.500-6.500s7.500 2.500 7.500 6.500" /></>,
    logout: <><path d="M14 4H5v16h9" /><path d="M10 12h10.500M17 8.500l3.500 3.500-3.500 3.500" /></>,
    site: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3c3 3 3.500 6 3.500 9S15 18 12 21c-3-3-3.500-6-3.500-9S9 6 12 3z" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    down: <path d="M6.500 9.500L12 15l5.500-5.500" />,
    eye: <><path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z" /><circle cx="12" cy="12" r="3" /></>,
    wrench: <path d="M20 7.500a5 5 0 0 1-6.700 4.700L7 18.500a2.100 2.100 0 0 1-3-3l6.300-6.300A5 5 0 0 1 16.500 4L14 6.500l.500 3 3 .500z" />,
    nurse: <><path d="M7.500 9a4.500 4.500 0 0 0 9 0V5.500L12 4 7.500 5.500z" /><path d="M12 5.500v2.500M10.800 6.700h2.400M4.500 20.500c0-4 3-6 7.500-6s7.500 2 7.500 6" /></>,
};

export function NavIcon({ name, size = 21, className = '' }: { name: string; size?: number; className?: string }) {
    return <svg className={`shrink-0 ${className}`} viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="1.900" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{P[name] ?? P.help}</svg>;
}
