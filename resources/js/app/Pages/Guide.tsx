import { Link, router } from '@inertiajs/react';
import { GUIDE, homeOf } from '../roles';
import { Chain } from '../ui/Guide';
import { usePageProps } from '../ui/kit';
import { Shell } from '../ui/Shell';

export default function Guide() {
    const { auth, guide } = usePageProps();
    if (!auth) return null;
    const g = GUIDE[auth.role];
    const tech = auth.role === 'technician';
    return (
        <Shell title="Guide" heading={guide ? `Bienvenue, ${auth.name.split(' ')[0]}` : 'Guide'}>
            <p className="-mt-3 mb-8 max-w-2xl text-lg"><strong className="text-up">{auth.roleLabel}.</strong> {g.mission}</p>
            {tech && <button type="button" className="btn btn-main mb-8" onClick={() => router.post('/guide/vu')}>Aller à mes interventions</button>}
            <div className="grid gap-10 lg:grid-cols-[1fr_22rem]">
                <section aria-labelledby="steps"><h2 id="steps" className="mb-4 text-xl">Votre travail dans Telema</h2>
                    <ol className="panel divide-y divide-line">{g.steps.map((s, i) => (
                        <li key={s.title} className="flex gap-4 p-4 sm:p-5"><span className="font-title text-2xl leading-none font-extrabold text-up" aria-hidden="true">{i + 1}</span><div className="min-w-0"><h3 className="text-lg">{s.title}</h3><p className="mt-1 text-mute">{s.text}</p>{tech ? null : <Link href={s.href} className="link mt-1 inline-flex min-h-11 items-center font-bold">Ouvrir : {s.link}</Link>}</div></li>
                    ))}</ol>
                    <h2 className="mt-8 mb-2 text-xl">Vos droits</h2>
                    <ul className="list-disc space-y-1 pl-5">{g.can.map((c) => <li key={c}>{c}</li>)}</ul><p className="mt-2 text-mute">{g.cannot}</p>
                </section>
                <section aria-labelledby="chain"><h2 id="chain" className="mb-3 text-xl">Qui fait quoi</h2><div className="panel p-3"><Chain me={auth.role} /></div>
                    {!tech && <Link href={homeOf(auth.role).href} className="btn btn-plain mt-5 w-full">Aller à ma page d'accueil</Link>}</section>
            </div>
        </Shell>
    );
}
