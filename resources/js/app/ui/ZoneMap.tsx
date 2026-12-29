import { useEffect, useMemo, useState } from 'react';

export type Place = { id: number; name: string; city: string; commune: string | null; province_code: string; lat: number; lng: number };
type Geo = { features: { properties: { name: string; code?: string; at?: [number, number]; size?: number }; geometry: { type: string; coordinates: number[][][] | number[][][][] } }[] };

// Kinshasa : la ville habitée. Maluku et Nsele continuent loin vers l'est, hors du cadre.
const VIEW = { kinshasa: [15.15, -4.5, 15.6, -4.27], pays: [12, -13.6, 31.5, 5.5] } as const;
const W = 640;

/** Carte dessinée en SVG à partir des vrais contours, sans fond externe. */
export function ZoneMap({ zone, hospitals }: { zone: 'kinshasa' | 'pays'; hospitals: Place[] }) {
    const [geo, setGeo] = useState<{ kinshasa?: Geo; pays?: Geo }>({});
    useEffect(() => {
        if (geo[zone]) return;
        let on = true;
        void fetch(zone === 'kinshasa' ? '/communes.geojson' : '/provinces.geojson').then((r) => r.json()).then((g: Geo) => { if (on) setGeo((x) => ({ ...x, [zone]: g })); }).catch(() => {});
        return () => { on = false; };
    }, [zone, geo]);
    const [x0, y0, x1, y1] = VIEW[zone];
    const k = W / (x1 - x0);
    const H = Math.round((y1 - y0) * k);
    const px = (lng: number) => (lng - x0) * k;
    const py = (lat: number) => (y1 - lat) * k;
    const shapes = useMemo(() => (geo[zone]?.features ?? []).map((f) => {
        const polys = (f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates) as number[][][][];
        return { name: f.properties.name, at: f.properties.at, size: f.properties.size ?? 0, code: f.properties.code, d: polys.flat().map((ring) => `M${ring.map(([a, b]) => `${px(a!).toFixed(1)} ${py(b!).toFixed(1)}`).join('L')}Z`).join('') };
        // La projection ne dépend que de la zone.
    }), [geo, zone]);
    const inKin = hospitals.filter((h) => h.commune);
    const covered = new Set(zone === 'kinshasa' ? inKin.map((h) => h.commune) : hospitals.map((h) => h.province_code));
    const pins = zone === 'kinshasa' ? inKin.map((h) => ({ x: h.lng, y: h.lat, label: h.name.replace('Hôpital Démo ', '') }))
        : [...new Map(hospitals.map((h) => [h.city, { x: h.lng, y: h.lat, label: h.city }])).values()];
    return (
        <svg key={zone} viewBox={`0 0 ${W} ${H}`} className="enter w-full" role="img" aria-label={zone === 'kinshasa' ? `Carte des communes de Kinshasa, avec ${inKin.length} hôpitaux fictifs` : `Carte des provinces du pays, avec ${pins.length} villes`}>
            {shapes.map((s) => <path key={s.name} d={s.d} fill={covered.has(zone === 'kinshasa' ? s.name : s.code ?? '') ? 'var(--up-wash)' : 'var(--panel)'} stroke="var(--edge)" strokeWidth={zone === 'kinshasa' ? 1.2 : 0.8} strokeLinejoin="round" />)}
            {zone === 'kinshasa' && shapes.filter((s) => s.at && !covered.has(s.name) && s.size > 0.0016 && s.size < 0.02).map((s) => <text key={s.name} x={px(s.at![0])} y={py(s.at![1])} textAnchor="middle" fontSize="11" fill="var(--mute)">{s.name}</text>)}
            {pins.map((p, i) => (
                <g key={p.label} className="enter" style={{ animationDelay: `${150 + i * 70}ms` }}>
                    <circle cx={px(p.x)} cy={py(p.y)} r="7" fill="var(--up)" stroke="var(--panel)" strokeWidth="2.500" />
                    <text x={px(p.x)} y={py(p.y) - 13} textAnchor="middle" fontSize="16" fontWeight="700" fill="var(--ink)" stroke="var(--panel)" strokeWidth="4" paintOrder="stroke" strokeLinejoin="round">{p.label}</text>
                </g>
            ))}
        </svg>
    );
}
