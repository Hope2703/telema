import type { CSSProperties, ReactNode } from 'react';

export type MachineType = 'incubator' | 'oxygen_concentrator' | 'monitor' | 'ultrasound' | 'autoclave' | 'vaccine_fridge' | 'xray' | 'generator';
export type MachineStatus = 'in_service' | 'degraded' | 'down' | 'retired';

// Chaque dessin est posé sur y = 110 et centré sur x = 60. « w » et « h » servent à calculer la chute.
const FIGURES: Record<MachineType, { w: number; h: number; art: ReactNode }> = {
    incubator: {
        w: 92, h: 92, art: <>
            <rect className="s" x="21" y="20" width="78" height="38" rx="15" /><rect className="o" x="21" y="20" width="78" height="38" rx="15" />
            <circle className="o" cx="46" cy="40" r="7.5" /><circle className="o" cx="74" cy="40" r="7.5" />
            <rect className="b" x="14" y="56" width="92" height="9" rx="4" /><rect className="b" x="26" y="67" width="68" height="22" rx="4" />
            <rect className="a" x="34" y="73" width="22" height="10" rx="2.5" /><circle className="s" cx="70" cy="78" r="3.5" /><circle className="s" cx="82" cy="78" r="3.5" />
            <path className="o" d="M36 90v10M84 90v10" /><circle className="b" cx="36" cy="105" r="5" /><circle className="b" cx="84" cy="105" r="5" />
        </>,
    },
    oxygen_concentrator: {
        w: 54, h: 90, art: <>
            <path className="o" d="M46 28v-6h28v6" /><rect className="b" x="34" y="28" width="52" height="74" rx="10" />
            <rect className="s" x="42" y="37" width="12" height="26" rx="4" /><rect className="a" x="45" y="48" width="6" height="12" rx="2" />
            <circle className="s" cx="70" cy="46" r="8" /><path className="ao" d="M70 46l3-4" />
            <path className="os" d="M44 74h32M44 82h32M44 90h32" /><circle className="b" cx="45" cy="105" r="5" /><circle className="b" cx="75" cy="105" r="5" />
        </>,
    },
    monitor: {
        w: 78, h: 92, art: <>
            <rect className="b" x="21" y="18" width="78" height="50" rx="8" /><rect className="s" x="28" y="25" width="64" height="36" rx="3" />
            <path className="ao" d="M33 44h12l5-11 8 20 6-13 3 4h20" /><path className="b" d="M57 68h6v30h-6z" /><rect className="b" x="48" y="76" width="24" height="7" rx="3" />
            <path className="o" d="M40 102h40" /><circle className="b" cx="40" cy="106" r="4" /><circle className="b" cx="80" cy="106" r="4" />
        </>,
    },
    ultrasound: {
        w: 76, h: 98, art: <>
            <rect className="b" x="39" y="12" width="50" height="34" rx="6" /><rect className="s" x="45" y="18" width="38" height="22" rx="2" />
            <path className="ao" d="M52 36c4-12 20-12 24 0" /><path className="b" d="M60 46h8v8h-8z" />
            <path className="b" d="M26 58l70-6c2 0 2 2 2 4v5c0 2-1 3-3 3l-66 5c-3 0-5-1-5-4v-3c0-2 0-4 2-4z" /><path className="b" d="M42 71l42-3-5 31H47z" />
            <path className="os" d="M53 80h20M54 88h18" /><path className="o" d="M28 68c-6 12 2 18 6 12" /><circle className="b" cx="50" cy="105" r="5" /><circle className="b" cx="77" cy="105" r="5" />
        </>,
    },
    autoclave: {
        w: 88, h: 78, art: <>
            <rect className="b" x="16" y="32" width="88" height="70" rx="9" /><circle className="s" cx="50" cy="67" r="25" /><circle className="o" cx="50" cy="67" r="15" />
            <path className="o" d="M50 52v30M35 67h30" /><rect className="a" x="83" y="44" width="13" height="16" rx="3" /><circle className="s" cx="89.500" cy="72" r="3.500" /><circle className="s" cx="89.500" cy="84" r="3.500" />
            <path className="o" d="M28 104v4M92 104v4" />
        </>,
    },
    vaccine_fridge: {
        w: 56, h: 98, art: <>
            <rect className="b" x="32" y="12" width="56" height="93" rx="8" /><path className="os" d="M34 41h52" /><rect className="a" x="40" y="22" width="22" height="10" rx="2.500" />
            <path className="os" d="M79 21v12M79 50v20" /><rect className="s" x="41" y="51" width="28" height="34" rx="4" /><path className="ao" d="M55 59v18M47 63.500l16 9M63 63.500l-16 9" />
            <path className="o" d="M42 105v3M78 105v3" />
        </>,
    },
    xray: {
        w: 92, h: 98, art: <>
            <path className="b" d="M20 14h11v90H20z" /><path className="b" d="M14 102h34v8H14z" /><path className="b" d="M31 24h40v9H31z" />
            <path className="b" d="M66 17h28a4 4 0 0 1 4 4v14a4 4 0 0 1-4 4H66a4 4 0 0 1-4-4V21a4 4 0 0 1 4-4z" /><path className="b" d="M72 39h16l4 8H68z" />
            <path className="ao" d="M73 54l-6 20M80 54v20M87 54l6 20" /><rect className="b" x="48" y="80" width="58" height="8" rx="3" /><path className="o" d="M62 89v19M94 89v19" />
        </>,
    },
    generator: {
        w: 96, h: 68, art: <>
            <path className="o" d="M16 98V50a6 6 0 0 1 6-6h76a6 6 0 0 1 6 6v48" /><rect className="b" x="24" y="52" width="50" height="38" rx="5" /><path className="s" d="M52 57L41 72h8l-4 13 13-16h-9z" />
            <rect className="b" x="78" y="62" width="19" height="28" rx="4" /><path className="os" d="M83 70h9M83 76h9M83 82h9" /><rect className="a" x="80" y="51" width="15" height="7" rx="2" />
            <path className="b" d="M12 92h96v7H12z" /><circle className="b" cx="30" cy="104" r="6" /><circle className="b" cx="90" cy="104" r="6" />
        </>,
    },
};

// Contour de la couveuse, pour que la chute pilotée au défilement garde toujours un point au sol.
const HULL = [[31, 110], [89, 110], [14, 58], [14, 63], [106, 58], [106, 63], [21, 35], [25, 24], [36, 20], [84, 20], [95, 24], [99, 35], [94, 89], [26, 89]] as const;
function groundShift(pivot: number, turn: number) {
    const a = (turn * Math.PI) / 2;
    return -Math.max(...HULL.map(([x, y]) => (x - pivot) * Math.sin(a) + (y - 110) * Math.cos(a)));
}

export const STATUS_LABEL: Record<MachineStatus, string> = { in_service: 'En service', degraded: 'Marche mal', down: 'En panne', retired: 'Réformée' };

type Props = { type: MachineType; status: MachineStatus; size?: number | string; stale?: boolean; title?: string; ground?: boolean; angle?: number; className?: string };

/** « angle » (0 à 1) remplace l'état quand le défilement pilote la chute, sur la page d'accueil. */
export function Machine({ type, status, size = 64, stale, title, ground, angle, className = '' }: Props) {
    const f = FIGURES[type] ?? FIGURES.monitor;
    const vars = { width: size, height: size, '--rx': 60 + f.w / 2, '--sx': -(f.w + f.h) / 2 } as CSSProperties;
    const driven = angle === undefined ? undefined : { transform: `translate(${(-(f.w + f.h) / 2) * angle}px, ${groundShift(60 + f.w / 2, angle)}px) rotate(${90 * angle}deg)`, transition: 'none' };
    return (
        <svg className={`mach shrink-0 ${className}`} viewBox="0 0 120 120" style={vars} data-status={status} data-stale={stale ? 'true' : undefined} role={title ? 'img' : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
            {ground && <path d="M2 112h116" stroke="var(--edge)" strokeWidth="2" strokeLinecap="round" />}
            <g className="fig" style={driven}>{f.art}</g>
        </svg>
    );
}

const TONE: Record<MachineStatus, string> = { in_service: 'text-up bg-up-wash', degraded: 'text-wait bg-wait-wash', down: 'text-down bg-down-wash', retired: 'text-mute bg-line/50' };

/** Posture, mot et couleur ensemble : jamais la couleur seule. */
export function StatusTag({ status, type = 'monitor', label, className = '' }: { status: MachineStatus; type?: MachineType; label?: string; className?: string }) {
    return (
        <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md py-0.5 pr-2 pl-1 text-sm font-bold ${TONE[status]} ${className}`}>
            <Machine type={type} status={status} size={20} />{label ?? STATUS_LABEL[status]}
        </span>
    );
}

export function Logo({ className = '' }: { className?: string }) {
    return (
        <span className={`inline-flex items-center gap-2 font-title text-[1.35rem] font-extrabold tracking-tight ${className}`}>
            <svg viewBox="0 0 32 32" width="28" height="28" aria-hidden="true"><rect width="32" height="32" rx="8" fill="var(--up)" /><path d="M7 24.500h18" stroke="var(--on)" strokeWidth="2.200" strokeLinecap="round" /><rect x="12.500" y="6.500" width="9" height="15.500" rx="2.200" fill="var(--on)" /><rect x="14.700" y="9" width="4.600" height="3" rx="1" fill="var(--up)" /></svg>
            Telema
        </span>
    );
}
