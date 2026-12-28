export const SYMPTOMS: Record<string, string> = {
    no_power: 'Ne s\'allume pas', alarm: 'Alarme', overheating: 'Chauffe trop', leak: 'Fuite', broken: 'Pièce cassée', not_cold: 'Ne refroidit plus', no_image: 'Pas d\'image', other: 'Autre',
};

export const INCIDENT_LABEL: Record<string, string> = {
    reported: 'Signalée', confirmed: 'Confirmée', assigned: 'Assignée', in_progress: 'En cours', waiting_part: 'En attente de pièce', repaired: 'Réparée, à vérifier', verified: 'Vérifiée', rejected: 'Rejetée', reopened: 'Rouverte',
};

const relative = new Intl.RelativeTimeFormat('fr', { numeric: 'auto' });

export function ago(iso: string | null | undefined, now = Date.now()): string {
    if (!iso) return 'jamais';
    const s = (new Date(iso).getTime() - now) / 1000;
    const a = Math.abs(s);
    if (a < 60) return 'à l\'instant';
    if (a < 3600) return relative.format(Math.round(s / 60), 'minute');
    if (a < 86400) return relative.format(Math.round(s / 3600), 'hour');
    if (a < 86400 * 45) return relative.format(Math.round(s / 86400), 'day');
    return relative.format(Math.round(s / 2629800), 'month');
}

const full = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
const day = new Intl.DateTimeFormat('fr', { day: 'numeric', month: 'short', year: 'numeric' });
export const dateTime = (iso: string) => full.format(new Date(iso));
export const date = (iso: string) => day.format(new Date(iso.length === 10 ? `${iso}T12:00:00` : iso));

export const NOT_ENOUGH = 'Pas assez de données';
export const percent = (rate: number | null) => (rate === null ? NOT_ENOUGH : `${(rate * 100).toLocaleString('fr', { maximumFractionDigits: 1 })} %`);
export const hours = (h: number | null) => (h === null ? NOT_ENOUGH : h >= 48 ? `${(h / 24).toLocaleString('fr', { maximumFractionDigits: 1 })} jours` : `${h.toLocaleString('fr', { maximumFractionDigits: 1 })} h`);
export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n > 1 ? many : one}`;
