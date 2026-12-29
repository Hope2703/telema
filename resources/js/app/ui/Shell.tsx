import { db } from '@/field/db';
import { Icon } from '@/field/icons';
import { Logo } from '@/shared/Machine';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { homeOf, initials, MENU } from '../roles';
import type { RoleKey } from '../types';
import { FirstVisit } from './Guide';
import { usePageProps } from './kit';
import { NavIcon } from './NavIcon';

/** Nom de la page au-dessus, quand elle n'est pas dans le menu ou qu'on est dans le détail. */
const BACK: Record<string, string> = {
    '/machines': 'Retour aux machines', '/pannes': 'Retour aux pannes', '/hopitaux': 'Retour aux hôpitaux', '/national': 'Retour à la vue nationale', '/api-jetons': 'Retour à l\'API',
};

function parentOf(path: string, role: RoleKey): string | null {
    const home = homeOf(role).href;
    if (path === home) return null;
    if (path.startsWith('/machines/') || path === '/importer') return '/machines';
    if (path.startsWith('/pannes/')) return '/pannes';
    if (path.startsWith('/hopitaux/')) return role === 'admin' ? '/hopitaux' : '/national';
    if (path === '/api-documentation') return '/api-jetons';
    return home;
}

async function logout(role: RoleKey) {
    // Rien du compte ne reste lisible sur un téléphone partagé.
    if (role === 'technician') await db.remove('kv', 'terrain').catch(() => {});
    router.post('/deconnexion');
}

/** L'espace du technicien est une autre application : navigation complète. */
const Go = ({ href, children, ...props }: { href: string; children: ReactNode; className?: string; role?: string; 'aria-current'?: 'page' }) => href === '/terrain' ? <a href={href} {...props}>{children}</a> : <Link href={href} {...props}>{children}</Link>;

export function Shell({ title, heading, actions, children, wide }: { title: string; heading?: ReactNode; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
    const { auth, flash, errors, guide, counts } = usePageProps();
    const { url } = usePage();
    const [menu, setMenu] = useState(false);
    const [hidden, setHidden] = useState<string | null>(null);
    const burger = useRef<HTMLButtonElement>(null);
    useEffect(() => { setMenu(false); }, [url]);
    useEffect(() => {
        if (!menu) return;
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setMenu(false); burger.current?.focus(); } };
        document.addEventListener('keydown', key);
        return () => document.removeEventListener('keydown', key);
    }, [menu]);
    if (!auth) return null;

    const path = url.split('?')[0]!;
    const items = MENU[auth.role].flatMap((g) => g.items);
    const home = homeOf(auth.role);
    const parent = parentOf(path, auth.role);
    const inMenu = items.some((i) => i.href === path);
    const above = parent && parent !== home.href ? items.find((i) => i.href === parent) : undefined;
    // Le détail d'une panne garde « Pannes » allumé dans le menu.
    const current = inMenu ? path : parent;

    return (
        <div className="min-h-dvh lg:pl-64">
            <Head title={title} />
            <a href="#contenu" className="btn btn-main fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">Aller au contenu</a>

            {menu && <div className="fixed inset-0 z-30 bg-ink/45 lg:hidden" onClick={() => setMenu(false)} aria-hidden="true" />}
            <aside id="menu" className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-line bg-panel transition-[translate,visibility] duration-250 lg:visible lg:translate-x-0 ${menu ? 'visible translate-x-0' : 'invisible -translate-x-full'}`}>
                <div className="flex min-h-16 items-center justify-between border-b border-line px-5">
                    <Go href={home.href}><Logo /><span className="sr-only">, accueil</span></Go>
                    <button type="button" className="btn -mr-3 px-3 lg:hidden" onClick={() => setMenu(false)} aria-label="Fermer le menu"><Icon name="close" /></button>
                </div>
                <nav aria-label="Principal" className="flex-1 overflow-y-auto px-3 py-3">
                    {MENU[auth.role].map((g, i) => (
                        <div key={g.title} className={i ? 'mt-3' : ''}>
                            <h2 className="px-3 pb-1 font-sans text-sm font-bold tracking-normal text-mute">{g.title}</h2>
                            <ul>{g.items.map((item) => {
                                const here = item.href === current && !['/profil', '/guide', '/notifications'].includes(path) || item.href === path;
                                const n = item.href === '/notifications' ? auth.unread : counts[item.href] ?? 0;
                                return (
                                    <li key={item.href}><Go href={item.href} aria-current={here ? 'page' : undefined} className={`flex min-h-10 items-center gap-3 rounded-lg px-3 transition-colors duration-150 max-lg:min-h-12 ${here ? 'bg-up font-bold text-on' : 'hover:bg-ground'}`}>
                                        <NavIcon name={item.icon} /><span className="flex-1">{item.label}</span>
                                        {n > 0 && <span className={`min-w-6 rounded-full px-1.5 text-center text-sm leading-6 font-bold ${here ? 'bg-on text-up' : item.href === '/alertes' ? 'bg-down text-on' : 'bg-line'}`}>{n}<span className="sr-only">{item.href === '/pannes' ? ' ouvertes' : item.href === '/comptes' ? ' demandes en attente' : ' à lire'}</span></span>}
                                    </Go></li>
                                );
                            })}</ul>
                        </div>
                    ))}
                </nav>
                <div className="border-t border-line p-3">
                    <Link href="/profil" aria-current={path === '/profil' ? 'page' : undefined} className={`flex min-h-14 items-center gap-3 rounded-lg px-2 transition-colors duration-150 hover:bg-ground ${path === '/profil' ? 'bg-ground' : ''}`}>
                        <Avatar name={auth.name} /><span className="min-w-0 leading-tight"><strong className="block truncate">{auth.name}</strong><span className="block text-sm text-mute">Voir mon profil</span></span>
                    </Link>
                </div>
            </aside>

            <div className="flex min-h-dvh min-w-0 flex-col">
                <div className="sticky top-0 z-20 flex min-h-16 items-center gap-2 border-b border-line bg-ground px-3 sm:px-6">
                    <button ref={burger} type="button" className="btn px-2 lg:hidden" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(true)}><NavIcon name="menu" size={24} /><span className="max-sm:sr-only">Menu</span></button>
                    <nav aria-label="Fil d'Ariane" className="min-w-0 flex-1 max-lg:hidden">
                        <ol className="flex items-center gap-1.5 text-[0.95rem]">
                            {parent && <li><Go href={home.href} className="link text-mute hover:text-ink">{home.label}</Go></li>}
                            {above && <li className="flex items-center gap-1.5"><Icon name="next" size={14} className="text-mute" /><Link href={above.href} className="link text-mute hover:text-ink">{above.label}</Link></li>}
                            <li className="flex min-w-0 items-center gap-1.5" aria-current="page">{parent && <Icon name="next" size={14} className="text-mute" />}<span className="truncate font-bold">{title}</span></li>
                        </ol>
                    </nav>
                    <span className="flex-1 lg:hidden"><Logo /></span>
                    <Link href="/guide" className="btn px-2 sm:px-3" aria-current={path === '/guide' ? 'page' : undefined}><NavIcon name="help" size={22} /><span className="max-sm:sr-only">Guide</span></Link>
                    <Link href="/notifications" className="btn relative px-2 sm:px-3" aria-label={auth.unread ? `Notifications, ${auth.unread} non lues` : 'Notifications'}><Icon name="bell" size={22} />{auth.unread > 0 && <span className="absolute top-0.5 right-0 min-w-5 rounded-full bg-down px-1 text-xs leading-5 font-bold text-on">{auth.unread > 99 ? '99+' : auth.unread}</span>}</Link>
                    <Account key={url} />
                </div>

                <main id="contenu" tabIndex={-1} className={`mx-auto w-full flex-1 px-4 py-5 outline-none sm:px-6 lg:py-7 ${wide ? 'max-w-[100rem]' : 'max-w-6xl'}`}>
                    {parent && !inMenu && <Go href={parent} className="btn btn-quiet mb-1 -ml-2 min-h-10"><Icon name="back" size={18} />{BACK[parent] ?? 'Retour à l\'accueil'}</Go>}
                    <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                        <h1 className="text-[clamp(1.7rem,1.4rem+1.2vw,2.2rem)]">{heading ?? title}</h1>
                        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
                    </header>
                    {flash.ok && flash.ok !== hidden && <p role="status" className="enter mb-5 flex items-center justify-between gap-3 rounded-xl bg-up-wash py-1 pl-4 font-bold text-up"><span className="py-2">{flash.ok}</span><button className="btn px-3" aria-label="Fermer ce message" onClick={() => setHidden(flash.ok)}><Icon name="close" size={18} /></button></p>}
                    {errors.rule && <p role="alert" className="enter mb-5 rounded-xl bg-down-wash p-4 font-bold text-down">{errors.rule}</p>}
                    {children}
                </main>
                <footer className="px-6 py-4 text-center text-sm text-mute">Démonstration non officielle, données fictives</footer>
            </div>
            {guide && path !== '/guide' && <FirstVisit />}
        </div>
    );
}

const Avatar = ({ name }: { name: string }) => <span className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-up font-title font-bold text-on" aria-hidden="true">{initials(name)}</span>;

/** Qui est connecté, et tout ce qui concerne son compte. */
function Account() {
    const { auth } = usePageProps();
    const [open, setOpen] = useState(false);
    const root = useRef<HTMLDivElement>(null);
    const button = useRef<HTMLButtonElement>(null);
    useEffect(() => {
        if (!open) return;
        const out = (e: Event) => { if (!root.current?.contains(e.target as Node)) setOpen(false); };
        const key = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); button.current?.focus(); } };
        document.addEventListener('pointerdown', out);
        document.addEventListener('focusin', out);
        document.addEventListener('keydown', key);
        return () => { document.removeEventListener('pointerdown', out); document.removeEventListener('focusin', out); document.removeEventListener('keydown', key); };
    }, [open]);
    if (!auth) return null;
    const row = 'flex min-h-11 w-full items-center gap-3 rounded-lg px-3 text-left hover:bg-ground';
    return (
        <div ref={root} className="relative">
            <button ref={button} type="button" aria-expanded={open} aria-controls="compte" onClick={() => setOpen(!open)} className="flex min-h-12 items-center gap-2.5 rounded-lg px-1.5 text-left hover:bg-panel">
                <Avatar name={auth.name} /><span className="leading-tight max-md:sr-only"><strong className="block">{auth.name}</strong><span className="block text-sm text-mute">{auth.roleLabel}</span></span><NavIcon name="down" size={18} className="max-md:hidden" />
            </button>
            {open && (
                <div id="compte" className="enter absolute top-full right-0 z-30 mt-1 w-72 rounded-xl border border-edge bg-panel p-2">
                    <p className="border-b border-line px-3 pt-1 pb-3 leading-snug"><strong className="block">{auth.name}</strong><span className="block text-sm break-all text-mute">{auth.email}</span><span className="block text-sm text-mute">{auth.roleLabel}{auth.hospital && `, ${auth.hospital.name}`}</span></p>
                    <ul className="pt-2">
                        <li><Link href="/profil" className={row}><NavIcon name="user" />Mon profil</Link></li>
                        <li><Link href="/guide" className={row}><NavIcon name="help" />Qui fait quoi : le guide</Link></li>
                        <li><Link href="/" className={row}><NavIcon name="site" />Retour au site</Link></li>
                        <li className="mt-1 border-t border-line pt-1"><button type="button" className={row} onClick={() => void logout(auth.role)}><NavIcon name="logout" />Se déconnecter</button></li>
                    </ul>
                </div>
            )}
        </div>
    );
}

/** Page introuvable ou erreur : ni menu, ni session. */
export function Plain({ title, children }: { title: string; children: ReactNode }) {
    return (
        <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 py-5"><Head title={title} />
            <Link href="/" className="self-start"><Logo /></Link>
            <main className="flex-1 py-8"><h1 className="mb-6 text-3xl">{title}</h1>{children}</main>
            <footer className="text-center text-sm text-mute">Démonstration non officielle, données fictives</footer>
        </div>
    );
}
