import { Icon } from '@/field/icons';
import { Machine, STATUS_LABEL } from '@/shared/Machine';
import type { GeoJSONSource, Map as MapLibre, Marker } from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { HospitalPoint, Sister } from '../types';

type Box = [[number, number], [number, number]];
const DRC: Box = [[12, -13.7], [31.5, 5.6]];
// La ville habitée : Maluku et Nsele s'étendent loin vers l'est.
const KINSHASA: Box = [[15.19, -4.475], [15.53, -4.3]];
// En dessous, les hôpitaux de Kinshasa se couvrent : un seul repère les rassemble.
const CITY_ZOOM = 8.5;
const GROUP = -1;
type Props = { hospitals: HospitalPoint[]; selected: number | null; onSelect: (id: number | null) => void; link?: { from: number; to: Sister } | null; province?: string | null; dark?: boolean; className?: string };
type Geo = { features: { properties: { code?: string; name: string; at: [number, number]; size: number }; geometry: { coordinates: unknown } }[] };
type Pin = { marker: Marker; el: HTMLElement };

/** Cadre d'une province, lu dans ses contours. */
function boxOf(coordinates: unknown): Box {
    const flat = (coordinates as number[][]).flat(Infinity) as number[];
    const [xs, ys] = [flat.filter((_, i) => i % 2 === 0), flat.filter((_, i) => i % 2 === 1)];
    return [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
}

/** De loin, Kinshasa tient en un repère : la somme de ses hôpitaux. */
function gather(hospitals: HospitalPoint[]): HospitalPoint[] {
    const kin = hospitals.filter((h) => h.commune);
    if (kin.length < 2) return hospitals;
    const sum = (k: 'standing' | 'degraded' | 'down' | 'total' | 'open' | 'vital') => kin.reduce((n, h) => n + h[k], 0);
    const worst = kin.find((h) => h.vital) ?? kin.find((h) => h.down) ?? kin[0]!;
    return [...hospitals.filter((h) => !h.commune), { ...worst, id: GROUP, name: 'Kinshasa', city: `${kin.length} hôpitaux`, lat: -4.33, lng: 15.32, standing: sum('standing'), degraded: sum('degraded'), down: sum('down'), total: sum('total'), open: sum('open'), vital: sum('vital'), stale: false, machines: [] }];
}

const css = (name: string, el: Element) => getComputedStyle(el).getPropertyValue(name).trim();

export function MapView({ hospitals: all, selected, onSelect, link, province, dark, className = '' }: Props) {
    const box = useRef<HTMLDivElement>(null);
    const map = useRef<MapLibre | null>(null);
    const lib = useRef<typeof import('maplibre-gl') | null>(null);
    const pins = useRef(new Map<number, Pin>());
    const taken = useRef(new Set<string>());
    taken.current = new Set(all.flatMap((h) => h.commune ?? []));
    const [ready, setReady] = useState(false);
    const [failed, setFailed] = useState(false);
    const [, redraw] = useState(0);
    const [far, setFar] = useState(province !== 'CD-KN');
    const hospitals = useMemo(() => (far ? gather(all) : all), [far, all]);

    useEffect(() => {
        let stop = false;
        void import('maplibre-gl').then((gl) => {
            if (stop || !box.current) return;
            lib.current = gl;
            gl.setWorkerUrl(workerUrl);
            const c = (n: string) => css(n, box.current!);
            let m: MapLibre;
            try {
                m = new gl.Map({
                    container: box.current, bounds: province === 'CD-KN' ? KINSHASA : DRC, fitBoundsOptions: { padding: 24 }, attributionControl: false, dragRotate: false, pitchWithRotate: false, minZoom: 3, maxZoom: 15, renderWorldCopies: false,
                    style: {
                        version: 8,
                        sources: {
                            provinces: { type: 'geojson', data: '/provinces.geojson', promoteId: 'code', attribution: 'Contours : <a href="https://www.geoboundaries.org">geoBoundaries</a>, © contributeurs <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL)' },
                            communes: { type: 'geojson', data: '/communes.geojson', attribution: '' },
                            points: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
                            link: { type: 'geojson', data: { type: 'FeatureCollection', features: [] } },
                        },
                        layers: [
                            { id: 'ground', type: 'background', paint: { 'background-color': c('--ground') } },
                            { id: 'fill', type: 'fill', source: 'provinces', paint: { 'fill-color': c('--panel') } },
                            { id: 'picked', type: 'fill', source: 'provinces', filter: ['==', ['get', 'code'], ''], paint: { 'fill-color': c('--up-wash') } },
                            { id: 'lines', type: 'line', source: 'provinces', paint: { 'line-color': c('--edge'), 'line-width': 0.9, 'line-opacity': 0.75 } },
                            { id: 'communes', type: 'line', source: 'communes', minzoom: CITY_ZOOM - 1, paint: { 'line-color': c('--edge'), 'line-width': 1, 'line-opacity': 0.8 } },
                            { id: 'link', type: 'line', source: 'link', layout: { 'line-cap': 'round' }, paint: { 'line-color': c('--info'), 'line-width': 4, 'line-dasharray': [0.4, 1.8] } },
                            { id: 'points', type: 'circle', source: 'points', paint: { 'circle-radius': 4, 'circle-color': c('--ink'), 'circle-stroke-width': 1.5, 'circle-stroke-color': c('--panel') } },
                        ],
                    },
                });
            } catch { setFailed(true); return; }
            m.addControl(new gl.AttributionControl({ compact: false }), 'bottom-left');
            m.addControl(new gl.NavigationControl({ showCompass: false }), 'top-right');
            m.touchZoomRotate.disableRotation();
            m.keyboard.disableRotation();
            map.current = m;
            m.on('zoom', () => setFar(m.getZoom() < CITY_ZOOM));
            m.on('load', () => { if (!stop) { setFar(m.getZoom() < CITY_ZOOM); setReady(true); } });
            // Noms des communes : seulement quand il y a la place de les lire.
            void fetch('/communes.geojson').then((r) => r.json()).then((g: Geo) => {
                if (stop) return;
                // Un hôpital occupe déjà la place : son repère se lit seul.
                const names = g.features.filter((f) => !taken.current.has(f.properties.name)).map((f) => {
                    const el = document.createElement('span');
                    el.textContent = f.properties.name;
                    el.className = 'pointer-events-none font-sans text-xs text-mute';
                    el.setAttribute('aria-hidden', 'true');
                    return { el, side: Math.sqrt(f.properties.size), marker: new gl.Marker({ element: el }).setLngLat(f.properties.at).addTo(m) };
                });
                const show = () => { const perDegree = (512 * 2 ** m.getZoom()) / 360; for (const n of names) n.el.style.visibility = n.side * perDegree > 74 && m.getZoom() > CITY_ZOOM ? 'visible' : 'hidden'; };
                show();
                m.on('zoom', show);
            }).catch(() => {});
        }, () => setFailed(true));
        return () => { stop = true; map.current?.remove(); map.current = null; pins.current.clear(); setReady(false); };
    }, [dark]);

    // Repères : du vrai HTML, pour que la machine tombe et se relève comme partout ailleurs.
    useEffect(() => {
        const [m, gl] = [map.current, lib.current];
        if (!ready || !m || !gl) return;
        for (const [id, pin] of pins.current) if (!hospitals.some((h) => h.id === id)) { pin.marker.remove(); pins.current.delete(id); }
        for (const h of hospitals) {
            if (!pins.current.has(h.id)) {
                const el = document.createElement('div');
                pins.current.set(h.id, { el, marker: new gl.Marker({ element: el, anchor: 'bottom' }).setLngLat([h.lng, h.lat]).addTo(m) });
            }
        }
        (m.getSource('points') as GeoJSONSource).setData({ type: 'FeatureCollection', features: hospitals.map((h) => ({ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: [h.lng, h.lat] } })) });

        // Deux hôpitaux de la même ville se couvriraient : on écarte leurs repères, le point garde la vraie place.
        const spread = () => {
            const items = hospitals.map((h) => { const p = m.project([h.lng, h.lat]); return { h, x: p.x, y: p.y, dx: 0, dy: -6 }; });
            const [w, t] = [104, 84];
            const width = m.getContainer().clientWidth;
            for (let round = 0; round < 150; round++) {
                let moved = false;
                // Un hôpital visible garde son repère entier dans le cadre.
                for (const i of items) if (i.x > 0 && i.x < width) i.dx = Math.min(Math.max(i.x + i.dx, w / 2), width - w / 2) - i.x;
                for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
                    const [a, b] = [items[i]!, items[j]!];
                    const ox = w - Math.abs(a.x + a.dx - b.x - b.dx);
                    const oy = t - Math.abs(a.y + a.dy - b.y - b.dy);
                    if (ox <= 0 || oy <= 0) continue;
                    moved = true;
                    if (ox < oy * 1.6) { const s = (a.x + a.dx <= b.x + b.dx ? -1 : 1) * (ox / 2 + 0.5); a.dx += s; b.dx -= s; } else { const s = (a.y + a.dy <= b.y + b.dy ? -1 : 1) * (oy / 2 + 0.5); a.dy += s; b.dy -= s; }
                }
                if (!moved) break;
            }
            for (const i of items) pins.current.get(i.h.id)?.marker.setOffset([i.dx, i.dy]);
        };
        spread();
        m.on('zoom', spread);
        m.on('resize', spread);
        redraw((n) => n + 1);
        return () => { m.off('zoom', spread); m.off('resize', spread); };
    }, [hospitals, ready]);

    useEffect(() => {
        const m = map.current;
        if (!ready || !m) return;
        // Kinshasa se lit par commune : la peindre tout entière ne dirait rien.
        m.setFilter('picked', ['==', ['get', 'code'], province === 'CD-KN' ? '' : province ?? '']);
        const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
        const a = link && all.find((h) => h.id === link.from);
        const b = link && all.find((h) => h.id === link.to.hospital_id);
        (m.getSource('link') as GeoJSONSource).setData({ type: 'FeatureCollection', features: a && b ? [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[a.lng, a.lat], [b.lng, b.lat]] } }] : [] });
        const one = all.find((h) => h.id === selected);
        const animate = { duration: still ? 0 : 900 };
        if (a && b) m.fitBounds([[Math.min(a.lng, b.lng), Math.min(a.lat, b.lat)], [Math.max(a.lng, b.lng), Math.max(a.lat, b.lat)]], { padding: { top: 130, bottom: 190, left: 90, right: 90 }, maxZoom: 12.6, ...animate });
        else if (one) m.easeTo({ center: [one.lng, one.lat], zoom: Math.max(m.getZoom(), one.commune ? 11.6 : 5.6), ...animate });
        else if (province === 'CD-KN') m.fitBounds(KINSHASA, { padding: 24, ...animate });
        else if (province) void fetch('/provinces.geojson').then((r) => r.json()).then((g: Geo) => { const f = g.features.find((x) => x.properties.code === province); if (f && map.current === m) m.fitBounds(boxOf(f.geometry.coordinates), { padding: 40, maxZoom: 9, ...animate }); }).catch(() => {});
        else m.fitBounds(DRC, { padding: 24, ...animate });
        // Les données relues toutes les minutes ne doivent pas déplacer la carte : seule la sélection le fait.
    }, [selected, link?.from, link?.to.hospital_id, province, ready]);

    const ward = all.find((h) => h.id === selected);
    return (
        <div className={`relative overflow-hidden ${className}`}>
            {/* MapLibre impose « position: relative » à son conteneur : c'est l'enveloppe qui donne la taille. */}
            <div className="absolute inset-0"><div ref={box} className="h-full w-full" role="region" aria-label="Carte des hôpitaux" /></div>
            {!ready && !failed && <div className="skeleton absolute inset-0" />}
            {failed && <p className="absolute inset-0 grid place-items-center p-6 text-center">La carte ne peut pas s'afficher sur cet appareil. La liste des hôpitaux donne les mêmes informations.</p>}
            {ready && hospitals.map((h) => {
                const pin = pins.current.get(h.id);
                return pin && createPortal(<Repere h={h} on={selected === h.id} onClick={() => { if (h.id === GROUP) map.current?.fitBounds(KINSHASA, { padding: 24, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200 }); else onSelect(selected === h.id ? null : h.id); }} />, pin.el, String(h.id));
            })}
            {ward && <Ward h={ward} onClose={() => onSelect(null)} />}
        </div>
    );
}

/** Les machines de l'hôpital choisi, posées sur la même ligne de sol : on les voit tomber et se relever. */
function Ward({ h, onClose }: { h: HospitalPoint; onClose: () => void }) {
    return (
        <section aria-label={`Machines de ${h.name}`} className="enter panel absolute inset-x-2 bottom-12 p-3 sm:bottom-8 sm:inset-x-3">
            <div className="flex items-center justify-between gap-2"><h3 className="text-base">{h.name} <span className="font-sans text-sm font-normal text-mute">{h.standing} debout sur {h.total}{h.stale && ', donnée ancienne'}</span></h3><button type="button" className="-my-2 -mr-1 grid h-10 w-10 place-items-center" onClick={onClose} aria-label="Fermer et revoir toute la carte"><Icon name="close" size={20} /></button></div>
            <ul className="mt-1 flex gap-1 overflow-x-auto pt-1" tabIndex={0} aria-label="Machines">{h.machines.map((m) => <li key={m.id} className="w-[5.4rem] shrink-0 text-center"><Machine type={m.type} status={m.status} stale={h.stale} size={54} ground className="mx-auto" title={`${m.name} : ${STATUS_LABEL[m.status]}`} /><span className={`block text-xs leading-tight ${m.status === 'down' ? 'font-bold text-down' : 'text-mute'}`}>{m.name}</span></li>)}</ul>
        </section>
    );
}

function Repere({ h, on, onClick }: { h: HospitalPoint; on: boolean; onClick: () => void }) {
    const alarm = h.vital > 0 && !h.stale;
    const words = h.stale ? 'ancienne' : h.down ? `${h.down} en panne` : 'tout est debout';
    return (
        <button type="button" onClick={onClick} aria-pressed={on} className={`group relative flex w-[104px] cursor-pointer flex-col items-center font-sans ${on ? 'z-10' : ''}`}>
            {alarm && <span className="absolute top-3 h-10 w-10 rounded-full border-2 border-down" style={{ animation: 'pulse-ring 1.8s ease-out infinite' }} />}
            {h.icon && <Machine type={h.icon.type} status={h.icon.status} stale={h.stale} size={48} />}
            <span className={`relative -mt-0.5 max-w-full rounded-md border px-1.5 py-0.5 text-center text-xs leading-tight font-bold ${on ? 'border-ink bg-ink text-ground' : h.stale ? 'border-dashed border-edge bg-panel text-mute' : h.down ? 'border-down bg-panel text-down' : 'border-line bg-panel text-ink'}`}>
                {h.name.startsWith('Hôpital Démo ') && <span className="sr-only">Hôpital Démo </span>}{h.name.replace('Hôpital Démo ', '')}<span className="sr-only">, {h.city} : </span><span className="block font-normal">{words}</span>
            </span>
        </button>
    );
}
