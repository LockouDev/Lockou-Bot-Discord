import type SharpType from 'sharp';
import { LocalizedError } from './I18n';

// O sharp ocupa ~16 MB, então só é carregado quando alguém usa /ocr ou /localizar
let SharpModule: typeof SharpType | null = null;

export async function loadSharp(): Promise<typeof SharpType> {
    if (!SharpModule) {
        const Imported = (await import('sharp')).default;
        // Keep native image processing small on the Oracle instance
        Imported.cache(false);
        Imported.concurrency(1);
        SharpModule = Imported;
    }
    return SharpModule;
}
export const MAX_IMAGE_BYTES = 10 * 1024 * 1024;
export const IMAGE_INPUT_OPTIONS = {
    limitInputPixels: 12_000_000,
    sequentialRead: true,
    pages: 1,
};

let imageJobActive = false;

export function tryAcquireImageJob(): (() => void) | null {
    if (imageJobActive) {
        return null;
    }

    imageJobActive = true;
    let released = false;

    return () => {
        if (!released) {
            imageJobActive = false;
            released = true;
        }
    };
}

export async function downloadImage(url: string): Promise<Buffer> {
    const response = await fetch(url, { signal: AbortSignal.timeout(20_000) });

    if (!response.ok || !response.body) {
        throw new LocalizedError('common.downloadFailed');
    }

    if (Number(response.headers.get('Content-Length')) > MAX_IMAGE_BYTES) {
        await response.body.cancel();
        throw new LocalizedError('common.fileTooBig');
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;

    try {
        while (true) {
            const chunk = await reader.read();

            if (chunk.done) {
                break;
            }

            size += chunk.value.byteLength;

            if (size > MAX_IMAGE_BYTES) {
                await reader.cancel();
                throw new LocalizedError('common.fileTooBig');
            }

            chunks.push(chunk.value);
        }

        return Buffer.concat(chunks, size);
    } finally {
        chunks.length = 0;
        reader.releaseLock();
    }
}
