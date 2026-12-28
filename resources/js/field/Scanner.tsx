import { useEffect, useRef, useState } from 'react';

type Detector = { detect: (source: CanvasImageSource) => Promise<{ rawValue: string }[]> };
declare global { interface Window { BarcodeDetector?: { new (o: { formats: string[] }): Detector; getSupportedFormats(): Promise<string[]> } } }

/** Lecteur natif du navigateur s'il existe, sinon jsQR (chargé seulement dans ce cas). */
async function reader(): Promise<(video: HTMLVideoElement) => Promise<string | null>> {
    if (window.BarcodeDetector && (await window.BarcodeDetector.getSupportedFormats()).includes('qr_code')) {
        const detector = new window.BarcodeDetector({ formats: ['qr_code'] });
        return async (video) => (await detector.detect(video))[0]?.rawValue ?? null;
    }
    const { default: jsQR } = await import('jsqr');
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    return async (video) => {
        const scale = Math.min(1, 640 / video.videoWidth);
        canvas.width = video.videoWidth * scale;
        canvas.height = video.videoHeight * scale;
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
        return jsQR(image.data, image.width, image.height, { inversionAttempts: 'dontInvert' })?.data ?? null;
    };
}

export default function Scanner({ onRead, onClose }: { onRead: (text: string) => void; onClose: () => void }) {
    const video = useRef<HTMLVideoElement>(null);
    const [error, setError] = useState('');
    const done = useRef(onRead);
    done.current = onRead;

    useEffect(() => {
        let stream: MediaStream | null = null;
        let stop = false;
        void (async () => {
            if (!navigator.mediaDevices?.getUserMedia) { setError('La caméra demande une adresse https. Tapez le code court.'); return; }
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
            } catch { setError('La caméra n\'est pas disponible ou a été refusée. Tapez le code court.'); return; }
            if (stop) { stream.getTracks().forEach((x) => x.stop()); return; }
            video.current!.srcObject = stream;
            await video.current!.play().catch(() => {});
            const read = await reader();
            while (!stop) {
                const text = video.current?.videoWidth ? await read(video.current).catch(() => null) : null;
                if (text && !stop) { done.current(text); return; }
                await new Promise((r) => setTimeout(r, 180));
            }
        })();
        return () => { stop = true; stream?.getTracks().forEach((x) => x.stop()); };
    }, []);

    return (
        <div className="enter mt-5">
            {error ? <p role="alert" className="rounded-xl bg-wait-wash p-4 font-bold">{error}</p> : (
                <div className="relative overflow-hidden rounded-2xl bg-ink">
                    <video ref={video} muted playsInline className="aspect-square w-full object-cover" aria-label="Image de la caméra" />
                    <div className="pointer-events-none absolute inset-[16%] rounded-2xl border-4 border-white" />
                </div>
            )}
            <button type="button" className="btn btn-quiet mt-2 w-full" onClick={onClose}>Fermer la caméra</button>
        </div>
    );
}
