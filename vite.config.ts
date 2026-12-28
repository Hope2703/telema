/// <reference types="vitest/config" />
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import laravel from 'laravel-vite-plugin';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
    plugins: [
        ...(mode === 'test' ? [] : [laravel({ input: ['resources/js/app/main.tsx', 'resources/js/field/main.tsx'], refresh: true })]),
        react(),
        tailwindcss(),
    ],
    resolve: { alias: { '@': fileURLToPath(new URL('./resources/js', import.meta.url)) } },
    build: { chunkSizeWarningLimit: 1100 },
    server: { host: '127.0.0.1', watch: { ignored: ['**/storage/**', '**/vendor/**'] } },
    test: { include: ['tests/js/**/*.test.ts'], environment: 'node' },
}));
