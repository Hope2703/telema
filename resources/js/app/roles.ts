import type { RoleKey } from './types';

export type MenuItem = { href: string; label: string; icon: string };
export type MenuGroup = { title: string; items: MenuItem[] };

const FAULTS = { href: '/pannes', label: 'Pannes', icon: 'fault' };
const ALERTS = { href: '/alertes', label: 'Alertes', icon: 'alert' };
const MACHINES = { href: '/machines', label: 'Machines', icon: 'machine' };
const UPKEEP = { href: '/maintenance', label: 'Maintenance', icon: 'calendar' };
const REPORTS = { href: '/rapports', label: 'Rapports', icon: 'report' };
const NATIONAL = { href: '/national', label: 'Vue nationale', icon: 'map' };
const USERS = { href: '/comptes', label: 'Comptes', icon: 'users' };

/** Le menu de chaque rôle. Le premier lien est sa page d'accueil. */
export const MENU: Record<RoleKey, MenuGroup[]> = {
    manager: [
        { title: 'Suivre', items: [{ href: '/hopital', label: 'Mon hôpital', icon: 'home' }, FAULTS, ALERTS] },
        { title: 'Le parc', items: [MACHINES, UPKEEP, { href: '/etiquettes', label: 'Étiquettes', icon: 'label' }, REPORTS] },
    ],
    agency: [
        { title: 'Suivre', items: [NATIONAL, FAULTS, ALERTS] },
        { title: 'Le parc', items: [MACHINES, UPKEEP, REPORTS] },
        { title: 'Gérer', items: [USERS] },
    ],
    admin: [
        { title: 'Configurer', items: [USERS, { href: '/hopitaux', label: 'Hôpitaux', icon: 'hospital' }, { href: '/reglages', label: 'Réglages', icon: 'settings' }, { href: '/api-jetons', label: 'API', icon: 'api' }] },
        { title: 'Suivre', items: [NATIONAL, FAULTS, ALERTS] },
        { title: 'Le parc', items: [MACHINES, UPKEEP, REPORTS] },
    ],
    technician: [{ title: 'Mon travail', items: [{ href: '/terrain', label: 'Mes interventions', icon: 'wrench' }, { href: '/notifications', label: 'Notifications', icon: 'alert' }] }],
};

/** La chaîne d'une panne : une personne, un geste. Reprise sur le site, à la connexion et dans le guide. */
export const CHAIN: { who: string; does: string; icon: string; role: RoleKey | null }[] = [
    { who: 'Infirmière', does: 'Scanne la machine et signale. Sans compte.', icon: 'nurse', role: null },
    { who: 'Responsable d\'hôpital', does: 'Confirme la panne et choisit un technicien.', icon: 'hospital', role: 'manager' },
    { who: 'Technicien', does: 'Accepte, répare, note ce qui a été changé.', icon: 'wrench', role: 'technician' },
    { who: 'Responsable d\'hôpital', does: 'Contrôle la machine et la remet en service.', icon: 'hospital', role: 'manager' },
    { who: 'Agence nationale', does: 'Voit tout en direct et aide là où ça bloque.', icon: 'map', role: 'agency' },
];

type Guide = { mission: string; steps: { title: string; text: string; href: string; link: string }[]; can: string[]; cannot: string };

export const GUIDE: Record<RoleKey, Guide> = {
    manager: {
        mission: 'Vous décidez pour un hôpital : quelle panne est réelle, qui la répare, et quand la machine peut resservir.',
        steps: [
            { title: 'Regardez ce qui vous attend', text: 'La page « Mon hôpital » montre les machines debout, et la liste « À faire ».', href: '/hopital', link: 'Mon hôpital' },
            { title: 'Confirmez et assignez', text: 'Ouvrez une panne, confirmez-la, choisissez un technicien. Il est prévenu aussitôt.', href: '/pannes', link: 'Les pannes' },
            { title: 'Contrôlez avant de remettre en service', text: 'Une machine réparée reste « en panne » tant que vous n\'avez pas coché les trois contrôles.', href: '/pannes?state=repaired', link: 'À vérifier' },
            { title: 'Collez une étiquette par machine', text: 'C\'est ce code que l\'infirmière scanne pour signaler.', href: '/etiquettes', link: 'Les étiquettes' },
        ],
        can: ['Voir et modifier les machines de votre hôpital', 'Confirmer, assigner, rejeter et vérifier les pannes', 'Imprimer les étiquettes, sortir le rapport du mois'],
        cannot: 'Vous ne voyez pas les autres hôpitaux.',
    },
    technician: {
        mission: 'Vous réparez. Telema vous dit où aller d\'abord, et garde la trace de votre travail, même sans réseau.',
        steps: [
            { title: 'Ouvrez vos interventions', text: 'La plus urgente est en haut. Une machine vitale passe avant les autres.', href: '/terrain', link: 'Mes interventions' },
            { title: 'Acceptez, puis démarrez', text: 'Si personne n\'accepte à temps, le responsable est averti.', href: '/terrain', link: 'Mes interventions' },
            { title: 'Notez les pièces et la réparation', text: 'Sans réseau, vos gestes sont gardés dans le téléphone et partent seuls ensuite.', href: '/terrain', link: 'Mes interventions' },
        ],
        can: ['Accepter et mener les interventions de votre hôpital', 'Noter une pièce, une photo, une attente', 'Lire l\'histoire d\'une machine en la scannant'],
        cannot: 'Vous ne remettez pas la machine en service : c\'est le responsable qui la contrôle.',
    },
    agency: {
        mission: 'Vous regardez Kinshasa, puis tout le pays, et vous aidez les hôpitaux qui n\'ont plus de machine vitale.',
        steps: [
            { title: 'Commencez par la carte', text: 'Kinshasa s\'ouvre en premier, commune par commune. « Tout le pays » est juste à côté.', href: '/national', link: 'La vue nationale' },
            { title: 'Répondez aux alertes', text: 'Quand la dernière machine vitale d\'un hôpital s\'arrête, Telema montre la plus proche. Appelez avant de déplacer quoi que ce soit.', href: '/alertes', link: 'Les alertes' },
            { title: 'Ouvrez les accès', text: 'Les demandes de compte arrivent dans « Comptes ». Vous acceptez ou refusez.', href: '/comptes', link: 'Les comptes' },
        ],
        can: ['Voir tous les hôpitaux et toutes les pannes', 'Créer les comptes et répondre aux demandes', 'Sortir le rapport national'],
        cannot: 'Vous ne confirmez pas une panne à la place d\'un hôpital.',
    },
    admin: {
        mission: 'Vous préparez Telema : les hôpitaux, les comptes et les délais. Ensuite, chacun travaille seul.',
        steps: [
            { title: 'Ajoutez les hôpitaux', text: 'Nom, province, commune pour Kinshasa, et position sur la carte.', href: '/hopitaux', link: 'Les hôpitaux' },
            { title: 'Donnez un compte à chaque responsable', text: 'Créez-le, ou répondez à une demande. La personne reçoit un lien pour choisir son mot de passe.', href: '/comptes', link: 'Les comptes' },
            { title: 'Réglez les délais', text: 'Après combien de temps sans réponse faut-il prévenir le responsable, puis l\'agence ?', href: '/reglages', link: 'Les réglages' },
        ],
        can: ['Gérer les hôpitaux, tous les comptes et les réglages', 'Créer des jetons pour l\'API', 'Voir ce que voit l\'agence'],
        cannot: 'Vous ne confirmez pas une panne à la place d\'un hôpital.',
    },
};

export const homeOf = (role: RoleKey) => MENU[role][0]!.items[0]!;
export const initials = (name: string) => name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
