import { Icon } from '@/field/icons';
import { Machine, type MachineStatus } from '@/shared/Machine';
import { plural } from '@/shared/text';
import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CHAIN } from '../roles';
import { NavIcon } from '../ui/NavIcon';
import { SiteFooter, SiteHeader } from '../ui/Site';
import { ZoneMap, type Place } from '../ui/ZoneMap';

const ACTS: { label: string; text: string; status: MachineStatus; tone: string }[] = [
    { label: 'Debout', text: 'La couveuse marche. Son code est collé dessus.', status: 'in_service', tone: 'text-up' },
    { label: 'Elle tombe', text: 'Une infirmière scanne le code et signale la panne.', status: 'down', tone: 'text-down' },
    { label: 'Quelqu\'un vient', text: 'Le technicien est prévenu. Il accepte et répare.', status: 'degraded', tone: 'text-wait' },
    { label: 'Elle se relève', text: 'Le responsable la contrôle. Elle est de nouveau debout.', status: 'in_service', tone: 'text-up' },
];

/** La vie d'une panne, jouée une fois. On peut l'arrêter ou choisir un moment. */
function Scene() {
    const [at, setAt] = useState(0);
    const [playing, setPlaying] = useState(() => !matchMedia('(prefers-reduced-motion: reduce)').matches);
    useEffect(() => {
        if (!playing) return;
        const t = setTimeout(() => { if (at < 3) setAt(at + 1); else setPlaying(false); }, at === 0 ? 1600 : 3000);
        return () => clearTimeout(t);
    }, [at, playing]);
    const act = ACTS[at]!;
    return (
        <div className="panel overflow-hidden">
            <div className="flex items-end justify-center border-b-[3px] border-ink pt-6">
                <Machine type="incubator" status={act.status} size="min(17rem, 38vh, 60vw)" className="translate-y-[7.8%]" />
            </div>
            <div className="p-4 sm:p-5">
                <div className="flex min-h-20 items-start justify-between gap-4"><div key={at} className="enter"><p className={`font-title text-xl font-bold ${act.tone}`}>{act.label}</p><p>{act.text}</p></div>
                    <button type="button" className="btn btn-plain shrink-0 px-3" onClick={() => { if (playing) setPlaying(false); else { if (at === 3) setAt(0); setPlaying(true); } }}>{playing ? 'Pause' : at === 3 ? 'Rejouer' : 'Lire'}</button></div>
                <ol className="mt-3 grid grid-cols-4 gap-1.5">{ACTS.map((a, i) => <li key={a.label}><button type="button" aria-label={`Moment ${i + 1} : ${a.label}`} aria-current={i === at ? 'step' : undefined} onClick={() => { setPlaying(false); setAt(i); }} className="flex h-6 w-full items-center"><span className={`h-1.5 w-full rounded-full transition-colors duration-300 ${i <= at ? 'bg-up' : 'bg-line'}`} /></button></li>)}</ol>
            </div>
        </div>
    );
}

/** Le bloc monte en place quand il entre à l'écran. Sans script ou sans animation, il est simplement là. */
function Reveal({ children, className = '' }: { children: ReactNode; className?: string }) {
    const ref = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const el = ref.current;
        if (!el || matchMedia('(prefers-reduced-motion: reduce)').matches || el.getBoundingClientRect().top < innerHeight) return;
        const o = new IntersectionObserver(([e]) => {
            if (!e?.isIntersecting) return;
            o.disconnect();
            [...el.children].forEach((c, i) => c.animate([{ opacity: 0, transform: 'translateY(28px)' }, { opacity: 1, transform: 'none' }], { duration: 650, delay: i * 90, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }));
        }, { rootMargin: '0px 0px -12% 0px' });
        o.observe(el);
        return () => o.disconnect();
    }, []);
    return <div ref={ref} className={className}>{children}</div>;
}

const WAYS = [
    { status: 'down', title: 'Signaler', text: 'L\'infirmière scanne le code collé sur la machine et dit ce qu\'elle voit. Moins de quinze secondes, sans compte, même sans réseau.' },
    { status: 'degraded', title: 'Réparer', text: 'Le technicien est prévenu et accepte. Si personne ne répond, le responsable est averti, puis l\'agence.' },
    { status: 'in_service', title: 'Remettre debout', text: 'Le responsable contrôle la machine avant de la remettre en service. L\'agence le voit au même instant.' },
] as const;

const FAQ = [
    ['Faut-il un compte pour signaler une panne ?', 'Non. On scanne le code de la machine, ou on tape ses six caractères. Le compte sert à ceux qui confirment, réparent ou suivent.'],
    ['Comment obtenir un compte ?', 'On le demande ici. L\'agence nationale accepte ou refuse, car un compte ouvre les données d\'un hôpital. La personne reçoit ensuite un lien pour choisir son mot de passe.'],
    ['Et quand il n\'y a pas de réseau ?', 'Le signalement attend dans le téléphone et part seul quand la connexion revient. Une seule panne, jamais deux. Le technicien travaille de la même façon.'],
    ['Y a-t-il des données de patients ?', 'Aucune. Telema parle des machines : pas de nom, pas de dossier, pas de donnée de santé.'],
] as const;

const wrap = 'mx-auto max-w-[1200px] px-4 sm:px-6';
const h2 = 'text-[clamp(1.8rem,1.4rem+1.6vw,2.7rem)] font-extrabold';

export default function Home({ demoToken, hospitals }: { demoToken: string | null; hospitals: Place[] }) {
    const [zone, setZone] = useState<'kinshasa' | 'pays'>('kinshasa');
    const kin = hospitals.filter((h) => h.commune);
    const away = hospitals.filter((h) => !h.commune);
    return (
        <div><Head title="Quand une machine tombe, quelqu'un doit le savoir" />
            <SiteHeader />
            <main>
                <section className={`${wrap} grid items-center gap-x-14 gap-y-8 py-8 lg:min-h-[min(calc(100dvh-4rem),46rem)] lg:grid-cols-[1.1fr_1fr] lg:py-6`}>
                    <div>
                        <h1 className="text-[clamp(2.3rem,1.3rem+3.1vw,3.9rem)] leading-[1.02] font-extrabold tracking-[-0.03em]">Quand une machine tombe, quelqu’un doit le savoir.</h1>
                        <p className="mt-5 max-w-[46ch] text-lg sm:text-xl">Telema montre quelles machines sont debout dans les hôpitaux de Kinshasa, puis de tout le pays, et prévient celui qui répare.</p>
                        <div className="mt-7 flex flex-wrap gap-3">
                            {demoToken ? <Link href="/demo" className="btn btn-main min-h-13 px-6 text-lg">Voir la démonstration</Link> : <Link href="/demander-un-compte" className="btn btn-main min-h-13 px-6 text-lg">Demander un compte</Link>}
                            <a href="/signaler" className="btn btn-plain min-h-13 px-6 text-lg">Signaler une panne</a>
                        </div>
                    </div>
                    <Scene />
                </section>

                <section id="fonctionnement" className="border-y border-line bg-panel"><div className={`${wrap} py-16 lg:py-20`}>
                    <h2 className={h2}>Comment ça marche</h2>
                    <Reveal className="mt-8 grid gap-10 md:grid-cols-3 md:gap-0">{WAYS.map((w, i) => (
                        <div key={w.title}><div className="border-b-[3px] border-ink"><Machine type="incubator" status={w.status} size={132} className="translate-y-[10px]" /></div><div className="md:pr-10"><h3 className="mt-5 text-2xl">{i + 1}. {w.title}</h3><p className="mt-2 text-lg">{w.text}</p></div></div>
                    ))}</Reveal>
                    {demoToken && <p className="mt-8"><a href={`/m/${demoToken}`} className="btn btn-plain">Essayer le signalement sur une couveuse fictive</a></p>}
                </div></section>

                <section id="roles" className={`${wrap} grid gap-x-14 gap-y-8 py-16 lg:grid-cols-[1fr_1.5fr] lg:py-20`}>
                    <div><h2 className={h2}>Qui fait quoi</h2><p className="mt-3 max-w-[42ch] text-lg">Une panne passe de main en main. Chacun a un seul geste à faire, et ne voit que ce qui le concerne.</p>
                        {demoToken && <Link href="/connexion" className="btn btn-main mt-6">Essayer un rôle</Link>}</div>
                    <Reveal className="divide-y divide-line border-y border-line">{CHAIN.map((c, i) => (
                        <div key={i} className="flex items-center gap-4 py-4"><span className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-up-wash text-up"><NavIcon name={c.icon} size={24} /></span><div><h3 className="text-xl">{c.who}</h3><p className="text-lg text-mute">{c.does}</p></div></div>
                    ))}</Reveal>
                </section>

                <section id="kinshasa" className="border-y border-line bg-panel"><div className={`${wrap} grid gap-x-14 gap-y-8 py-16 lg:grid-cols-[1fr_1.25fr] lg:py-20`}>
                    <div>
                        <h2 className={h2}>D’abord Kinshasa. Ensuite, province par province.</h2>
                        <ol className="mt-6 space-y-5 text-lg">
                            <li><strong className="block font-title text-xl">1. Kinshasa</strong>Les 24 communes sont dessinées. {kin.length > 0 && <>Dans la démonstration, {plural(kin.length, 'hôpital fictif', 'hôpitaux fictifs')} : {kin.map((h) => h.commune).join(', ')}.</>}</li>
                            <li><strong className="block font-title text-xl">2. Le reste du pays</strong>L'administrateur ajoute un hôpital, son responsable reçoit un compte, les étiquettes sont imprimées. Rien d'autre à installer. {away.length > 0 && <>Déjà montrées : {[...new Set(away.map((h) => h.city))].join(', ')}.</>}</li>
                        </ol>
                    </div>
                    <div>
                        <div role="group" aria-label="Zone affichée" className="mb-3 inline-flex rounded-xl border border-edge p-1">{([['kinshasa', 'Kinshasa'], ['pays', 'Tout le pays']] as const).map(([k, label]) => <button key={k} type="button" aria-pressed={zone === k} onClick={() => setZone(k)} className={`min-h-11 rounded-lg px-5 font-bold transition-colors duration-150 ${zone === k ? 'bg-ink text-ground' : 'hover:bg-ground'}`}>{label}</button>)}</div>
                        <div className="grid min-h-72 place-items-center rounded-xl bg-ground p-2 [&>svg]:max-h-[30rem]"><ZoneMap zone={zone} hospitals={hospitals} /></div>
                    </div>
                </div></section>

                <section id="questions" className={`${wrap} grid gap-x-14 gap-y-6 py-16 lg:grid-cols-[1fr_1.5fr] lg:py-20`}>
                    <h2 className={h2}>Questions</h2>
                    <div className="divide-y divide-line border-y border-line">{FAQ.map(([q, a]) => <details key={q} className="group"><summary className="flex min-h-16 items-center justify-between gap-4 text-lg font-bold"><span>{q}</span><Icon name="next" size={20} className="transition-transform duration-200 group-open:rotate-90" /></summary><p className="max-w-prose pb-5 text-lg">{a}</p></details>)}</div>
                </section>

                <section className="bg-up text-on"><div className={`${wrap} flex flex-wrap items-center justify-between gap-6 py-12`}>
                    <div><h2 className={h2}>Votre hôpital veut essayer ?</h2><p className="mt-2 text-lg">Demandez un compte. L'agence répond par e-mail.</p></div>
                    <Link href="/demander-un-compte" className="btn min-h-13 bg-on px-6 text-lg text-up hover:opacity-90">Demander un compte</Link>
                </div></section>
            </main>
            <SiteFooter />
        </div>
    );
}
