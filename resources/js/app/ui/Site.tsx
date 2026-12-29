import { Icon } from '@/field/icons';
import { Logo, Machine } from '@/shared/Machine';
import { Head, Link } from '@inertiajs/react';
import { useEffect, useState, type ReactNode } from 'react';
import { CHAIN, homeOf } from '../roles';
import { usePageProps } from './kit';
import { NavIcon } from './NavIcon';

const LINKS = [['#fonctionnement', 'Comment ça marche'], ['#roles', 'Qui fait quoi'], ['#kinshasa', 'Kinshasa'], ['#questions', 'Questions']] as const;

export function SiteHeader() {
    const { auth, demo } = usePageProps();
    const [open, setOpen] = useState(false);
    useEffect(() => {
        if (!open) return;
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
        document.addEventListener('keydown', key);
        return () => document.removeEventListener('keydown', key);
    }, [open]);
    const space = auth && <a href={homeOf(auth.role).href} className="btn btn-main">Mon espace</a>;
    return (
        <header className="sticky top-0 z-30 border-b border-line bg-ground">
            <div className="mx-auto flex min-h-16 max-w-[1200px] items-center gap-4 px-4 sm:px-6">
                <Link href="/" aria-label="Telema, accueil"><Logo /></Link>
                <nav aria-label="Principal" className="flex-1 max-lg:hidden"><ul className="flex gap-1">{LINKS.map(([href, label]) => <li key={href}><a href={href} className="flex min-h-11 items-center rounded-lg px-2.5 whitespace-nowrap transition-colors duration-150 hover:bg-line/60">{label}</a></li>)}{demo && <li><Link href="/demo" className="flex min-h-11 items-center rounded-lg px-2.5 whitespace-nowrap transition-colors duration-150 hover:bg-line/60">Démonstration</Link></li>}</ul></nav>
                <div className="flex items-center gap-2 max-lg:ml-auto">
                    {space ?? <><Link href="/connexion" className="btn btn-plain max-sm:hidden">Se connecter</Link><Link href="/demander-un-compte" className="btn btn-main max-md:hidden">Demander un compte</Link></>}
                    <button type="button" className="btn px-2 lg:hidden" aria-expanded={open} aria-controls="site-menu" onClick={() => setOpen(!open)}>{open ? <Icon name="close" /> : <NavIcon name="menu" size={24} />}Menu</button>
                </div>
            </div>
            {open && <nav id="site-menu" aria-label="Menu" className="enter border-t border-line px-4 py-3 lg:hidden"><ul>
                {LINKS.map(([href, label]) => <li key={href}><a href={href} onClick={() => setOpen(false)} className="flex min-h-12 items-center">{label}</a></li>)}
                {demo && <li><Link href="/demo" className="flex min-h-12 items-center">Démonstration</Link></li>}
                <li><a href="/signaler" className="flex min-h-12 items-center">Signaler une panne</a></li>
            </ul>{!auth && <div className="mt-2 grid gap-2 sm:grid-cols-2"><Link href="/connexion" className="btn btn-plain">Se connecter</Link><Link href="/demander-un-compte" className="btn btn-main">Demander un compte</Link></div>}</nav>}
        </header>
    );
}

export function SiteFooter() {
    const { demo } = usePageProps();
    const a = 'link inline-flex min-h-9 items-center';
    return (
        <footer className="border-t border-line">
            <div className="mx-auto grid max-w-[1200px] gap-8 px-4 py-10 sm:grid-cols-[1.6fr_1fr_1fr] sm:px-6">
                <div><Logo /><p className="mt-2 max-w-[38ch] text-mute">« Telema » veut dire « lève-toi » en lingala. Démonstration non officielle, données fictives.</p></div>
                <nav aria-label="Utiliser Telema"><h2 className="text-base">Utiliser</h2><ul className="mt-1"><li><a href="/signaler" className={a}>Signaler une panne</a></li>{demo && <li><Link href="/demo" className={a}>Démonstration</Link></li>}<li><a href="/openapi.json" className={a}>Description de l'API</a></li></ul></nav>
                <nav aria-label="Compte"><h2 className="text-base">Compte</h2><ul className="mt-1"><li><Link href="/connexion" className={a}>Se connecter</Link></li><li><Link href="/demander-un-compte" className={a}>Demander un compte</Link></li><li><Link href="/mot-de-passe-oublie" className={a}>Mot de passe oublié</Link></li></ul></nav>
                <p className="text-sm text-mute sm:col-span-3">Contours des provinces : geoBoundaries. Contours des communes : © contributeurs <a className="underline" href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> (ODbL).</p>
            </div>
        </footer>
    );
}

/** Connexion, demande de compte, mot de passe : à gauche ce qu'est Telema, à droite le formulaire. */
export function AuthFrame({ title, intro, children, back = ['/', 'Retour au site'] }: { title: string; intro?: ReactNode; children: ReactNode; back?: [string, string] }) {
    const { flash } = usePageProps();
    return (
        <div className="min-h-dvh lg:grid lg:grid-cols-[minmax(24rem,0.8fr)_1fr]">
            <Head title={title} />
            <aside className="dark relative flex-col overflow-hidden bg-ground px-10 pt-6 pb-10 text-ink max-lg:hidden lg:sticky lg:top-0 lg:flex lg:h-dvh">
                <Link href="/" aria-label="Telema, accueil" className="self-start"><Logo /></Link>
                <div className="my-auto py-6">
                    <h2 className="max-w-[16ch] text-[clamp(1.8rem,1.2rem+1.6vw,2.6rem)] font-extrabold">Une panne, et chacun sait quoi faire.</h2>
                    <ol className="mt-6 space-y-3">{CHAIN.map((c, i) => <li key={i} className="enter flex gap-3 leading-snug" style={{ animationDelay: `${120 + i * 90}ms` }}><NavIcon name={c.icon} className="mt-0.5 text-up" /><span><strong>{c.who}.</strong> <span className="text-mute">{c.does}</span></span></li>)}</ol>
                </div>
                <div className="relative flex items-end gap-6 border-b-[3px] border-ink max-[60rem]:hidden [@media(max-height:680px)]:hidden" aria-hidden="true">{(['incubator', 'monitor', 'oxygen_concentrator'] as const).map((t) => <Machine key={t} type={t} status="in_service" size={92} className="translate-y-[7px]" />)}</div>
            </aside>
            <div className="flex min-h-dvh flex-col px-4 sm:px-8">
                <div className="flex min-h-16 items-center justify-between gap-3"><Link href={back[0]} className="btn btn-quiet -ml-2"><Icon name="back" size={18} />{back[1]}</Link><Link href="/" aria-label="Telema, accueil" className="lg:hidden"><Logo /></Link></div>
                <main className="mx-auto w-full max-w-md flex-1 py-6 lg:py-2 lg:flex lg:flex-col lg:justify-center">
                    <h1 className="text-[2rem]">{title}</h1>
                    {intro && <div className="mt-2 text-mute">{intro}</div>}
                    {flash?.ok && <p role="status" className="mt-4 rounded-xl bg-up-wash p-3 font-bold text-up">{flash.ok}</p>}
                    <div className="mt-5">{children}</div>
                </main>
                <footer className="py-4 text-center text-sm text-mute">Démonstration non officielle, données fictives</footer>
            </div>
        </div>
    );
}
