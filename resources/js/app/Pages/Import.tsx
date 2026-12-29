import { Link, router, useForm } from '@inertiajs/react';
import { useState } from 'react';
import { plural } from '@/shared/text';
import { Shell } from '../ui/Shell';

type ImportT = { id: string; filename: string; rows: Record<string, string | number | null>[]; errors: { line: number; column: string; message: string }[]; confirmed: boolean };

export default function Import({ import: data }: { import: ImportT | null }) {
    return <Shell title="Importer des machines">{data ? <Preview data={data} /> : <Upload />}</Shell>;
}

function Upload() {
    const f = useForm<{ file: File | null }>({ file: null });
    const [over, setOver] = useState(false);
    return (
        <div className="max-w-2xl">
            <ol className="mb-6 space-y-1"><li>1. <a className="link font-bold" href="/importer/modele">Téléchargez le modèle CSV</a>, il s'ouvre dans Excel.</li><li>2. Remplacez les deux lignes d'exemple par vos machines.</li><li>3. Envoyez le fichier : rien n'est ajouté avant votre validation.</li></ol>
            <form onSubmit={(e) => { e.preventDefault(); f.post('/importer'); }}>
                <label onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); f.setData('file', e.dataTransfer.files[0] ?? null); }}
                    className={`flex min-h-40 flex-col items-center justify-center gap-1 rounded-2xl border-2 border-dashed p-6 text-center transition-colors duration-150 focus-within:outline-3 focus-within:outline-info ${over ? 'border-up bg-up-wash' : 'border-edge bg-panel hover:border-ink'}`}>
                    <span className="text-lg font-bold">{f.data.file ? f.data.file.name : 'Choisir ou déposer un fichier CSV'}</span><span className="text-mute">1 Mo et 1 000 lignes au maximum</span>
                    <input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => f.setData('file', e.target.files?.[0] ?? null)} />
                </label>
                {f.errors.file && <p role="alert" className="mt-2 font-bold text-down">{f.errors.file}</p>}
                <button className="btn btn-main mt-4" disabled={!f.data.file || f.processing}>{f.processing ? 'Lecture…' : 'Contrôler le fichier'}</button>
            </form>
        </div>
    );
}

const COLS = [['type', 'Type'], ['name', 'Nom'], ['brand', 'Marque'], ['model', 'Modèle'], ['serial', 'Série'], ['service', 'Service'], ['commissioned_on', 'En service'], ['maintenance_every_days', 'Maint. (j)']] as const;

function Preview({ data }: { data: ImportT }) {
    const [busy, setBusy] = useState(false);
    const bad = new Set(data.errors.map((e) => e.line));
    return (
        <>
            <p className="mb-4 text-mute">{data.filename} · {plural(data.rows.length, 'ligne lue', 'lignes lues')}</p>
            {data.errors.length > 0 ? (
                <section className="mb-6 rounded-xl border border-down bg-down-wash p-4"><h2 className="text-xl text-down">{plural(data.errors.length, 'erreur')}, rien n'a été ajouté</h2><p>Corrigez le fichier, puis envoyez-le de nouveau.</p><ul className="mt-3 space-y-1">{data.errors.slice(0, 100).map((e, i) => <li key={i}><strong>Ligne {e.line}, {e.column} :</strong> {e.message}</li>)}</ul></section>
            ) : <p className="mb-6 rounded-xl bg-up-wash p-4 font-bold text-up">{data.confirmed ? 'Cet import a été validé.' : 'Aucune erreur. Vérifiez l\'aperçu, puis validez.'}</p>}
            <div className="mb-6 flex flex-wrap gap-2">
                {!data.errors.length && !data.confirmed && <button className="btn btn-main" disabled={busy} onClick={() => router.post(`/importer/${data.id}/valider`, {}, { onStart: () => setBusy(true), onFinish: () => setBusy(false) })}>Ajouter {plural(data.rows.length, 'machine')}</button>}
                <Link href="/importer" className="btn btn-plain">Choisir un autre fichier</Link>
            </div>
            <ul className="panel divide-y divide-line sm:hidden">{data.rows.slice(0, 50).map((r) => <li key={r.line} className={`p-3 ${bad.has(Number(r.line)) ? 'bg-down-wash' : ''}`}><strong>Ligne {r.line} : {r.name ?? 'sans nom'}</strong><br /><span className="text-mute">{[r.type, r.brand, r.model, r.service].filter(Boolean).join(' · ')}</span></li>)}</ul>
            <div className="panel hidden overflow-x-auto sm:block"><table className="w-full text-left text-[0.95rem]"><thead><tr className="border-b border-line"><th className="p-2.5">Ligne</th>{COLS.map(([k, l]) => <th key={k} className="p-2.5">{l}</th>)}</tr></thead><tbody>{data.rows.slice(0, 50).map((r) => <tr key={r.line} className={`border-b border-line last:border-0 ${bad.has(Number(r.line)) ? 'bg-down-wash' : ''}`}><td className="p-2.5 font-bold">{r.line}</td>{COLS.map(([k]) => <td key={k} className="p-2.5">{r[k]}</td>)}</tr>)}</tbody></table></div>
            {data.rows.length > 50 && <p className="mt-2 text-mute">Aperçu des 50 premières lignes.</p>}
        </>
    );
}
