import { Logo, Machine } from '@/shared/Machine';
import { Head, Link } from '@inertiajs/react';
import { useEffect, useRef, useState } from 'react';
import { usePageProps } from '../ui/kit';

const STEPS = [
    ['Elle tombe', 'Une infirmière scanne le code collé sur la machine et dit ce qu\'elle voit. Moins de quinze secondes, sans compte, même sans réseau.'],
    ['Quelqu\'un vient', 'Le technicien est prévenu et accepte. Si personne ne répond, le responsable est averti, puis l\'agence.'],
    ['Elle se relève', 'Le responsable contrôle la machine avant de la dire debout. Le pays le voit au même instant.'],
] as const;

const ease = (x: number) => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };

/** Position dans la scène, de 0 (en haut) à 1 (dernière étape au centre), lue sur la page elle-même. */
function useScene(ref: React.RefObject<HTMLElement | null>) {
    const [p, set] = useState(0);
    useEffect(() => {
        let frame = 0;
        const read = () => { frame = 0; const r = ref.current?.getBoundingClientRect(); if (r) set(Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - innerHeight)))); };
        const on = () => { frame ||= requestAnimationFrame(read); };
        read();
        window.addEventListener('scroll', on, { passive: true });
        window.addEventListener('resize', on);
        return () => { cancelAnimationFrame(frame); window.removeEventListener('scroll', on); window.removeEventListener('resize', on); };
    }, [ref]);
    return p;
}

export default function Home({ demoToken }: { demoToken: string | null }) {
    const { auth } = usePageProps();
    const scene = useRef<HTMLElement>(null);
    const p = useScene(scene);
    const [still] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
    // Debout, puis la chute (elle accélère), couchée, redressée à moitié, et enfin debout.
    const fall = Math.min(1, Math.max(0, (p - 0.08) / 0.18)) ** 2.4;
    const angle = still ? (p < 0.2 ? 0 : p < 0.85 ? 1 : 0) : fall - 0.22 * ease((p - 0.5) / 0.12) - 0.78 * ease((p - 0.76) / 0.18);
    const status = angle < 0.06 ? 'in_service' : p > 0.5 ? 'degraded' : 'down';

    return (
        <div className="overflow-x-clip"><Head title="Quand une machine tombe, quelqu'un doit le savoir" />
            <header className="relative z-20 mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-2 px-4 py-4 sm:px-8">
                <Logo />
                <nav aria-label="Principal" className="flex items-center gap-1 sm:gap-3"><a href="/signaler" className="btn btn-quiet max-sm:hidden">Signaler une panne</a>{auth ? <a href={{ admin: '/comptes', agency: '/national', manager: '/hopital', technician: '/terrain' }[auth.role]} className="btn btn-plain">Mon espace</a> : <Link href="/connexion" className="btn btn-plain">Se connecter</Link>}</nav>
            </header>
            <main>
                <section ref={scene} className="relative -mt-20">
                    {/* La machine reste en place pendant que le texte avance ; la ligne de sol traverse tout l'écran. */}
                    <div className="pointer-events-none sticky top-0 h-dvh max-md:z-20" aria-hidden="true">
                        {/* Téléphone : le texte disparaît derrière la machine au lieu de la traverser. */}
                        <div className="absolute inset-x-0 bottom-0 h-[42dvh] bg-linear-to-b from-transparent to-ground to-20% md:hidden" style={{ opacity: Math.min(1, p / 0.06) }} />
                        <div className="absolute inset-x-0 bottom-[9vh] h-[3px] bg-ink md:bottom-[16vh]" />
                        <div className="absolute bottom-[9vh] left-1/2 w-[min(58vw,34vh,calc(100dvh-29rem))] -translate-x-1/2 md:right-[7vw] md:bottom-[16vh] md:left-auto md:w-[min(40vw,66vh)] md:translate-x-0">
                            <Machine type="incubator" status={status} angle={angle} size="100%" className="aspect-square h-auto! translate-y-[7.4%]" />
                        </div>
                    </div>
                    <div className="relative z-10 -mt-[100dvh]">
                        <div className="mx-auto flex min-h-dvh max-w-7xl flex-col px-4 pt-24 sm:px-8 md:justify-center md:pt-4 md:pb-[14vh]">
                            <h1 className="max-w-[13ch] text-[clamp(2.6rem,1.4rem+5vw,5.6rem)] leading-[0.98] font-extrabold tracking-[-0.035em]">Quand une machine tombe, quelqu’un doit le savoir.</h1>
                            <p className="mt-5 max-w-[34ch] text-xl md:mt-7">Telema montre quelles machines sont debout dans les hôpitaux, et prévient celui qui répare.</p>
                            <div className="mt-6 flex flex-wrap items-center gap-2 md:mt-8">{demoToken && <Link href="/demo" className="btn btn-main min-h-14 px-7 text-lg">Voir la démonstration</Link>}</div>
                        </div>
                        <ol>
                            {STEPS.map(([title, text], i) => (
                                <li key={title} className="mx-auto flex min-h-dvh max-w-7xl items-start px-4 pt-[14vh] sm:px-8 md:items-center md:pt-0">
                                    <div className="max-w-[26rem]"><p className="font-title text-xl font-bold text-mute" aria-hidden="true">{i + 1}</p><h2 className="text-[clamp(2.2rem,1.6rem+2.6vw,4rem)] font-extrabold tracking-[-0.03em]">{title}</h2><p className="mt-3 text-xl">{text}</p></div>
                                </li>
                            ))}
                        </ol>
                    </div>
                </section>

                <section className="border-t border-line bg-panel">
                    <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-8 md:grid-cols-[1fr_1.4fr] md:py-24">
                        <h2 className="max-w-[14ch] text-[clamp(2rem,1.5rem+2vw,3.2rem)] font-extrabold">Pensé pour une salle de soins, pas pour un bureau.</h2>
                        <dl className="space-y-6 text-lg">
                            <div><dt className="font-title text-2xl font-bold">Sans réseau</dt><dd className="mt-1 max-w-prose">Le signalement attend dans le téléphone et part seul quand la connexion revient. Une seule panne, jamais deux.</dd></div>
                            <div><dt className="font-title text-2xl font-bold">La plus proche</dt><dd className="mt-1 max-w-prose">Quand la dernière machine vitale d'un hôpital s'arrête, Telema montre où se trouve la suivante.</dd></div>
                            <div><dt className="font-title text-2xl font-bold">Rien sur les patients</dt><dd className="mt-1 max-w-prose">Telema parle des machines. Aucun nom, aucun dossier, aucune donnée de santé.</dd></div>
                        </dl>
                    </div>
                </section>
                {demoToken && <section className="mx-auto max-w-7xl px-4 py-16 sm:px-8 md:py-24"><h2 className="max-w-[18ch] text-[clamp(2rem,1.5rem+2vw,3.2rem)] font-extrabold">Essayez avec une couveuse fictive.</h2><div className="mt-6 flex flex-wrap gap-3"><Link href="/demo" className="btn btn-main min-h-14 px-7 text-lg">Ouvrir la démonstration</Link><a href={`/m/${demoToken}`} className="btn btn-plain min-h-14 px-7 text-lg">Signaler une panne fictive</a></div></section>}
            </main>
            <footer className="border-t border-line px-4 py-6 text-center text-sm text-mute"><p className="mb-2 sm:hidden"><a href="/signaler" className="btn btn-quiet">Signaler une panne</a></p>Démonstration non officielle, données fictives. Contours des provinces : geoBoundaries et contributeurs OpenStreetMap (ODbL).</footer>
        </div>
    );
}
