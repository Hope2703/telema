import { useEffect, useRef, useState } from 'react';
import { Icon } from './icons';
import { useText } from './lib';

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

export default function Scanner({ onRead, onClose, onType }: { onRead: (text: string) => void; onClose: () => void; onType?: () => void }) {
    const video = useRef<HTMLVideoElement>(null);
    const { t } = useText();
    const [error, setError] = useState<'' | 'refused' | 'https'>('');
    const [round, setRound] = useState(0);
    const done = useRef(onRead);
    done.current = onRead;

    useEffect(() => {
        let stream: MediaStream | null = null;
        let stop = false;
        void (async () => {
            if (!navigator.mediaDevices?.getUserMedia) { setError('https'); return; }
            try {
                stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
            } catch { setError('refused'); return; }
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
    }, [round]);

    if (error) return (
        <div className="enter panel mt-5 p-4">
            <div role="alert"><p className="flex items-center gap-2 font-title text-xl font-bold"><Icon name="camera" className="text-wait" />{t.noCamera}</p><p className="mt-2">{error === 'https' ? t.noCameraHttps : t.noCameraHelp}</p></div>
            <div className="mt-4 flex flex-wrap gap-2">
                {error === 'refused' && <button type="button" className="btn btn-main" onClick={() => { setError(''); setRound((n) => n + 1); }}>{t.retry}</button>}
                <button type="button" className="btn btn-plain" onClick={onType ?? onClose}>{t.typeCode}</button>
            </div>
        </div>
    );

    return (
        <div className="enter mt-5">
            <div className="relative overflow-hidden rounded-2xl bg-ink">
                <video ref={video} muted playsInline className="aspect-square w-full object-cover" aria-label="Image de la caméra" />
                <div className="pointer-events-none absolute inset-[16%] rounded-2xl border-4 border-white" />
            </div>
            <button type="button" className="btn btn-quiet mt-2 w-full" onClick={onClose}>{t.closeCamera}</button>
        </div>
    );
}
