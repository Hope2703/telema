import { Icon } from '@/field/icons';
import { Logo } from '@/shared/Machine';
import { Head, Link, router, usePage } from '@inertiajs/react';
import { useEffect, useState, type ReactNode } from 'react';
import { usePageProps } from './kit';

const MENU = {
    manager: [['/hopital', 'Accueil'], ['/pannes', 'Pannes'], ['/machines', 'Machines'], ['/maintenance', 'Maintenance'], ['/alertes', 'Alertes'], ['/etiquettes', 'Étiquettes'], ['/rapports', 'Rapports']],
    agency: [['/national', 'Vue nationale'], ['/pannes', 'Pannes'], ['/machines', 'Machines'], ['/maintenance', 'Maintenance'], ['/alertes', 'Alertes'], ['/rapports', 'Rapports'], ['/comptes', 'Comptes']],
    admin: [['/comptes', 'Comptes'], ['/hopitaux', 'Hôpitaux'], ['/reglages', 'Réglages'], ['/api-jetons', 'API'], ['/national', 'Vue nationale'], ['/pannes', 'Pannes'], ['/machines', 'Machines'], ['/maintenance', 'Maintenance'], ['/alertes', 'Alertes'], ['/rapports', 'Rapports']],
    technician: [['/terrain', 'Mes interventions'], ['/notifications', 'Notifications']],
} as const;

export function Shell({ title, heading, actions, children, wide }: { title: string; heading?: ReactNode; actions?: ReactNode; children: ReactNode; wide?: boolean }) {
    const { auth, flash, errors } = usePageProps();
    const { url } = usePage();
    const [menu, setMenu] = useState(false);
    const [hidden, setHidden] = useState<string | null>(null);
    useEffect(() => { setMenu(false); }, [url]);
    if (!auth) return null;
    const path = url.split('?')[0]!;
    const items = MENU[auth.role].map(([href, label]) => {
        const here = path === href || path.startsWith(`${href}/`);
        const props = { 'aria-current': here ? ('page' as const) : undefined, className: `flex min-h-11 items-center rounded-lg px-3 font-bold transition-colors duration-150 ${here ? 'bg-ink text-ground' : 'text-ink hover:bg-line/60'}` };
        // L'espace du technicien est une autre application : navigation complète.
        return <li key={href}>{href === '/terrain' ? <a href={href} {...props}>{label}</a> : <Link href={href} {...props}>{label}</Link>}</li>;
    });
    const bell = (className: string) => <Link href="/notifications" className={`btn btn-plain relative px-3 ${className}`} aria-label={auth.unread ? `Notifications, ${auth.unread} non lues` : 'Notifications'}><Icon name="bell" size={22} />{auth.unread > 0 && <span className="absolute -top-1.5 -right-1.5 min-w-5 rounded-full bg-down px-1 text-xs leading-5 font-bold text-on">{auth.unread > 99 ? '99+' : auth.unread}</span>}</Link>;
    return (
        <div className="min-h-dvh lg:grid lg:grid-cols-[15.5rem_1fr]">
            <Head title={title} />
            <a href="#contenu" className="btn btn-main fixed top-2 left-2 z-50 -translate-y-20 focus:translate-y-0">Aller au contenu</a>
            <aside className="border-line lg:sticky lg:top-0 lg:flex lg:h-dvh lg:flex-col lg:p-4">
                <div className="flex min-h-16 items-center justify-between border-b border-line px-4 lg:min-h-12 lg:border-0 lg:px-2">
                    <Link href={MENU[auth.role][0][0]} aria-label="Telema, accueil"><Logo /></Link>
                    <div className="flex items-center gap-3 lg:hidden">{bell('')}<button type="button" className="btn btn-plain px-3" aria-expanded={menu} aria-controls="menu" onClick={() => setMenu(!menu)}>{menu ? 'Fermer' : 'Menu'}</button></div>
                </div>
                <div id="menu" className={`${menu ? 'enter block' : 'hidden'} border-b border-line p-4 lg:flex lg:flex-1 lg:flex-col lg:overflow-y-auto lg:border-0 lg:p-0 lg:pt-5`}>
                    <nav aria-label="Principal"><ul className="space-y-0.5">{items}</ul></nav>
                    <div className="mt-6 border-t border-line pt-4 lg:mt-auto">
                        <p className="px-3 leading-tight font-bold">{auth.name}</p><p className="px-3 text-sm text-mute">{auth.roleLabel}{auth.hospital && <><br />{auth.hospital.name}</>}</p>
                        <button type="button" className="btn btn-quiet mt-1 ml-1" onClick={() => router.post('/deconnexion')}>Se déconnecter</button>
                    </div>
                </div>
            </aside>
            <div className="flex min-w-0 flex-col border-line lg:border-l">
                <main id="contenu" tabIndex={-1} className={`mx-auto w-full flex-1 px-4 py-5 outline-none sm:px-6 lg:py-8 ${wide ? 'max-w-[100rem]' : 'max-w-6xl'}`}>
                    <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                        <h1 className="text-[clamp(1.75rem,1.4rem+1.4vw,2.4rem)]">{heading ?? title}</h1>
                        <div className="flex flex-wrap items-center gap-2">
                            {actions}
                            {bell('max-lg:hidden')}
                        </div>
                    </header>
                    {flash.ok && flash.ok !== hidden && <p role="status" className="enter mb-5 flex items-center justify-between gap-3 rounded-xl bg-up-wash py-1 pl-4 font-bold text-up"><span className="py-2">{flash.ok}</span><button className="btn px-3" aria-label="Fermer ce message" onClick={() => setHidden(flash.ok)}><Icon name="close" size={18} /></button></p>}
                    {errors.rule && <p role="alert" className="enter mb-5 rounded-xl bg-down-wash p-4 font-bold text-down">{errors.rule}</p>}
                    {children}
                </main>
                <footer className="px-6 py-4 text-center text-sm text-mute">Démonstration non officielle, données fictives</footer>
            </div>
        </div>
    );
}

/** Pages sans menu : connexion, erreurs. */
export function Plain({ title, children }: { title: string; children: ReactNode }) {
    const { flash } = usePageProps();
    return (
        <div className="mx-auto flex min-h-dvh max-w-md flex-col px-4 py-5"><Head title={title} />
            <Link href="/" className="self-start"><Logo /></Link>
            <main className="flex-1 py-8"><h1 className="mb-6 text-3xl">{title}</h1>{/* Une adresse inconnue n'a pas de session : pas de « flash ». */}
                {flash?.ok && <p role="status" className="mb-5 rounded-xl bg-up-wash p-4 font-bold text-up">{flash.ok}</p>}{children}</main>
            <footer className="text-center text-sm text-mute">Démonstration non officielle, données fictives</footer>
        </div>
    );
}
