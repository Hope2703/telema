import { Icon } from '@/field/icons';
import { Link, router } from '@inertiajs/react';
import { useState } from 'react';
import { CHAIN, GUIDE } from '../roles';
import type { RoleKey } from '../types';
import { Dialog, usePageProps } from './kit';
import { NavIcon } from './NavIcon';

/** Qui fait quoi, dans l'ordre d'une panne. La place de la personne connectée est marquée. */
export function Chain({ me }: { me?: RoleKey }) {
    return (
        <ol className="relative space-y-1">
            {CHAIN.map((c, i) => {
                const mine = me !== undefined && c.role === me;
                return (
                    <li key={i} className={`relative flex gap-3 rounded-xl p-2 ${mine ? 'bg-up-wash' : ''}`}>
                        {i < CHAIN.length - 1 && <span className="absolute top-11 -bottom-3 left-7 w-0.5 -translate-x-1/2 bg-line" aria-hidden="true" />}
                        <span className={`relative grid h-10 w-10 shrink-0 place-items-center rounded-full ${mine ? 'bg-up text-on' : 'border border-edge bg-panel'}`}><NavIcon name={c.icon} /></span>
                        <span className="leading-snug"><strong className="block">{c.who}{mine && <span className="font-normal"> (vous)</span>}</strong><span className={mine ? '' : 'text-mute'}>{c.does}</span></span>
                    </li>
                );
            })}
        </ol>
    );
}

/** À la première connexion : le rôle, la chaîne, puis chaque geste avec sa vraie page. */
export function FirstVisit() {
    const { auth } = usePageProps();
    const [at, setAt] = useState(0);
    const [open, setOpen] = useState(true);
    if (!auth) return null;
    const g = GUIDE[auth.role];
    const last = g.steps.length + 1;
    const step = g.steps[at - 2];
    const close = () => { if (!open) return; setOpen(false); router.post('/guide/vu', {}, { preserveScroll: true, preserveState: true }); };
    return (
        <Dialog open={open} onClose={close} title={at === 0 ? `Bienvenue, ${auth.name.split(' ')[0]}` : at === 1 ? 'Qui fait quoi' : step!.title}>
            <div className="flex min-h-72 flex-col" aria-live="polite">
                <div key={at} className="enter flex-1">
                    {at === 0 && <><p className="font-bold text-up">{auth.roleLabel}{auth.hospital && `, ${auth.hospital.name}`}</p><p className="mt-2 text-lg">{g.mission}</p><p className="mt-4 text-mute">Ce guide prend une minute. Vous le retrouverez en haut de chaque page, bouton « Guide ».</p></>}
                    {at === 1 && <Chain me={auth.role} />}
                    {step && <><p className="text-lg">{step.text}</p><Link href={step.href} onClick={close} className="btn btn-plain mt-5">Ouvrir : {step.link}</Link></>}
                </div>
                <div className="mt-6 flex items-center justify-between gap-3">
                    <p className="text-sm text-mute">{at + 1} sur {last + 1}</p>
                    <div className="flex gap-2">
                        {at === 0 ? <button type="button" className="btn btn-quiet" onClick={close}>Passer le guide</button> : <button type="button" className="btn btn-plain" onClick={() => setAt(at - 1)}>Retour</button>}
                        <button type="button" className="btn btn-main" onClick={() => (at === last ? close() : setAt(at + 1))}>{at === last ? 'Commencer' : <>Suivant<Icon name="next" size={18} /></>}</button>
                    </div>
                </div>
            </div>
        </Dialog>
    );
}
