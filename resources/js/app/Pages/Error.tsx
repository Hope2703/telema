import { Machine } from '@/shared/Machine';
import { Plain } from '../ui/Shell';

const TEXT: Record<number, [string, string]> = {
    403: ['Accès réservé', 'Votre rôle ne permet pas d\'ouvrir cette page.'], 404: ['Page introuvable', 'Cette adresse n\'existe pas, ou vous n\'avez pas le droit de la voir.'],
    429: ['Trop de demandes', 'Attendez une minute, puis recommencez.'], 500: ['Une erreur est survenue', 'L\'incident est noté dans le journal du serveur. Réessayez dans un instant.'], 503: ['Maintenance en cours', 'Telema revient dans quelques minutes.'],
};

export default function ErrorPage({ status, message }: { status: number; message: string | null }) {
    const [title, text] = TEXT[status] ?? TEXT[500]!;
    return <Plain title={title}><Machine type="monitor" status="down" size={150} ground /><p className="mt-5 text-lg">{status === 403 && message && message !== 'This action is unauthorized.' ? message : text}</p><a href="/" className="btn btn-main mt-6">Revenir à l'accueil</a></Plain>;
}
