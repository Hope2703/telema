import '@/shared/theme.css';
import { createInertiaApp } from '@inertiajs/react';
import type { ComponentType } from 'react';
import { createRoot } from 'react-dom/client';

const pages = import.meta.glob<{ default: ComponentType }>('./Pages/*.tsx');

void createInertiaApp({
    title: (title) => (title ? `${title} · Telema` : 'Telema'),
    resolve: async (name) => {
        const load = pages[`./Pages/${name}.tsx`];
        if (!load) throw new Error(`Page inconnue : ${name}`);
        return (await load()).default;
    },
    setup: ({ el, App, props }) => { if (el) createRoot(el).render(<App {...props} />); },
    progress: { color: '#0B6B4F', showSpinner: false },
});
