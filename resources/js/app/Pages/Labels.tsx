import { Machine, type MachineStatus, type MachineType } from '@/shared/Machine';
import { plural } from '@/shared/text';
import { useState } from 'react';
import { Check, Empty } from '../ui/kit';
import { Shell } from '../ui/Shell';

type M = { id: number; name: string; type: MachineType; service: string; code: string; status: MachineStatus };

export default function Labels({ machines, localUrl }: { machines: M[]; localUrl: string | null }) {
    const [ids, setIds] = useState<number[]>([]);
    const all = ids.length === machines.length;
    const url = `/etiquettes/pdf?${ids.map((i) => `ids[]=${i}`).join('&')}`;
    return (
        <Shell title="Étiquettes" actions={ids.length > 0 && <a className="btn btn-main" href={url} target="_blank" rel="noreferrer">Ouvrir le PDF, {plural(ids.length, 'étiquette')}</a>}>
            {localUrl && <p className="mb-5 rounded-xl border border-wait bg-wait-wash p-4"><strong className="text-wait">Adresse locale.</strong> Les QR codes contiennent {localUrl}. Ils ne marcheront que sur ce réseau. N'imprimez pas d'étiquettes définitives.</p>}
            <p className="mb-3 max-w-2xl text-mute">Planche A4. Chaque étiquette porte le QR code, le nom, le code court et la consigne.</p>
            {machines.length ? <div className="panel px-4">
                <Check label={<strong>{all ? 'Tout décocher' : 'Tout cocher'}</strong>} checked={all} onChange={(on) => setIds(on ? machines.map((m) => m.id) : [])} />
                <ul className="divide-y divide-line border-t border-line">{machines.map((m) => <li key={m.id}><Check checked={ids.includes(m.id)} onChange={(on) => setIds(on ? [...ids, m.id] : ids.filter((i) => i !== m.id))} label={<span className="flex items-center gap-3"><Machine type={m.type} status={m.status} size={40} /><span className="leading-tight"><strong>{m.name}</strong><br /><span className="text-sm text-mute">{m.service} · code {m.code}</span></span></span>} /></li>)}</ul>
            </div> : <Empty title="Aucune machine">Ajoutez d'abord des machines à l'inventaire.</Empty>}
        </Shell>
    );
}
