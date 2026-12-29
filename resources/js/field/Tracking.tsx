import { useLive, LIVE_LABEL, type Reverb } from '@/shared/live';
import { Machine, type MachineStatus, type MachineType } from '@/shared/Machine';
import { ago, dateTime, plural } from '@/shared/text';
import { useEffect, useState } from 'react';
import { Link, readBoot, useNow, useText } from './lib';
import { PublicFrame } from './PublicFrame';

type Progress = {
    ref: string; machine: { name: string; type: MachineType; status: MachineStatus; service: string }; hospital: string; status: string; label: string; reports: number; since: string;
    steps: { id: number; text: string; actor: string; at: string }[]; reverb: Reverb;
};

export function Tracking({ code }: { code: string }) {
    const { t } = useText();
    const [boot] = useState(() => { const b = readBoot<Progress>('tracking'); return b?.ref === code ? b : null; });
    const [reverb, setReverb] = useState<Reverb>(boot?.reverb ?? null);
    const { data, state, refresh } = useLive<Progress>(`/public/suivi/${code}`, boot, `tracking.${code}`, reverb);
    // Ouvert depuis la coquille hors ligne : l'adresse du direct arrive avec les données.
    useEffect(() => { if (data?.reverb && !reverb) setReverb(data.reverb); }, [data, reverb]);
    useNow();

    if (!data) return (
        <PublicFrame back={['/signaler', 'Signaler une autre machine']}><h1 className="mt-8 text-2xl">Suivi {code}</h1>
            {state === 'offline' ? <><p className="mt-2 text-mute">Impossible de lire ce suivi pour l'instant. Vérifiez le numéro ou le réseau.</p><button className="btn btn-main mt-5" onClick={() => void refresh()}>{t.retry}</button></> : <div className="skeleton mt-5 h-40" />}
        </PublicFrame>
    );
    const closed = data.status === 'verified' || data.status === 'rejected';
    return (
        <PublicFrame back={['/signaler', 'Signaler une autre machine']}>
            <div className="flex items-end gap-4 pt-5">
                <Machine type={data.machine.type} status={data.machine.status} size={132} ground title={data.machine.name} />
                <div className="pb-2"><p className="text-sm text-mute">{t.number}</p><p className="font-title text-2xl font-extrabold tracking-wide">{data.ref}</p></div>
            </div>
            <h1 className="mt-5 text-3xl" role="status">{data.label}</h1>
            <p className="mt-1 text-mute">{data.machine.name}, {data.machine.service} · {data.hospital}</p>
            <p className="mt-1 text-sm text-mute">{plural(data.reports, 'confirmation')} · signalée {ago(data.since)} · <span className="font-bold">{LIVE_LABEL[state]}</span></p>
            <ol className="mt-6 border-l-2 border-line">
                {[...data.steps].reverse().map((s, i) => (
                    <li key={s.id} className="enter relative pb-5 pl-6">
                        <span className={`absolute top-1.5 -left-[9px] h-4 w-4 rounded-full border-[3px] border-ground ${i === 0 ? (closed ? 'bg-up' : 'bg-info') : 'bg-edge'}`} />
                        <p className={i === 0 ? 'font-bold' : ''}>{s.text}</p>
                        <p className="text-sm text-mute">{s.actor}, <time dateTime={s.at} title={dateTime(s.at)}>{ago(s.at)}</time></p>
                    </li>
                ))}
            </ol>
            <Link to="/signaler" className="btn btn-quiet w-full">{t.another}</Link>
        </PublicFrame>
    );
}
