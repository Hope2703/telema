import type { Reverb } from '@/shared/live';
import type { MachineStatus, MachineType } from '@/shared/Machine';

export type RoleKey = 'technician' | 'manager' | 'agency' | 'admin';
export type Shared = {
    auth: { name: string; email: string; role: RoleKey; roleLabel: string; hospital: { id: number; name: string } | null; unread: number } | null;
    guide: boolean; counts: Record<string, number>;
    flash: { ok: string | null; secret: string | null }; demo: boolean; reverb: Reverb; errors: Record<string, string>;
};
export type Paged<T> = { rows: T[]; current: number; last: number; total: number };
export type Option = { value: string; label: string; hint?: string };
export type Sister = { hospital_id: number; hospital: string; city: string; in_service: number; distance_km: number };
export type AlertT = {
    id: number; type: 'last_standing' | 'escalation_manager' | 'escalation_agency' | 'recurrent' | 'twin_part'; label: string; level: 'max' | 'high' | 'info'; message: string; facts: Record<string, unknown>;
    hospital: { id: number; name: string }; machine: { name: string; type: MachineType } | null; ref: string | null; at: string; resolved_at: string | null;
};
export type IncidentRow = {
    ref: string; status: string; statusLabel: string; severity: 'down' | 'degraded'; symptom: string; since: string; closed_at: string | null;
    machine: { id: number; name: string; type: MachineType; status: MachineStatus; service: string; vital: boolean }; assignee: string | null; reports: number | null; hospital: string | null;
};
export type Line = { id: number; type: string; text: string; detail: string | null; actor: string; at: string; to: string | null; photo: string | null; ref: string | null };
export type HospitalPoint = {
    id: number; name: string; city: string; commune: string | null; province: string; lat: number; lng: number; standing: number; degraded: number; down: number; total: number; open: number; vital: number; state: 'vital' | 'down' | 'ok';
    icon: { type: MachineType; status: MachineStatus } | null; availability: number | null; updated_at: string | null; stale: boolean; machines: { id: number; type: MachineType; name: string; status: MachineStatus }[];
};
export type Trends = {
    days: { date: string; standing: number; total: number }[]; weeks: { from: string; opened: number; closed: number }[];
    types: { type: MachineType; label: string; down: number; total: number }[];
};
export type Zone = { hospitals: number; down: number };
export type Snapshot = {
    figures: { standing: number; down: number; vital: number; recovery_hours: number | null; recovery_count: number }; hospitals: HospitalPoint[]; alerts: AlertT[];
    feed: { id: number; text: string; to: string | null; type: string; hospital: string; hospital_id: number; machine: string | null; at: string }[]; at: string;
    elsewhere: number; zones: { kinshasa: Zone; country: Zone };
};
