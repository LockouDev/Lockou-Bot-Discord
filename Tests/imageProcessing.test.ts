import { describe, expect, spyOn, test } from 'bun:test';
import { randomFillSync } from 'node:crypto';
import { loadSharp, tryAcquireImageJob } from '../Services/ImageProcessing';
import { preparePhoto } from '../Services/PhotoLocation';
import Localizar from '../Commands/Utilidades/localizar';
import Ocr from '../Commands/Utilidades/ocr';
import type { ChatInputCommandInteraction } from 'discord.js';

const Sharp = await loadSharp();

describe('processamento leve de imagens', () => {
    test('reduz uma imagem complexa e limita a prévia a 1024 pixels e 512 KB', async () => {
        const raw = randomFillSync(Buffer.alloc(1_600 * 1_200 * 3));
        const input = await Sharp(raw, { raw: { width: 1_600, height: 1_200, channels: 3 } })
            .jpeg({ quality: 90 }).toBuffer();
        const prepared = await preparePhoto(input);
        const metadata = await Sharp(prepared.image).metadata();

        expect(prepared.image.length).toBeLessThanOrEqual(512 * 1024);
        expect(prepared.image.length).toBeLessThan(input.length);
        expect(Math.max(metadata.width!, metadata.height!)).toBeLessThanOrEqual(1_024);
        expect(metadata.format).toBe('jpeg');
    });

    test('recusa imagens maiores que 12 megapixels antes de redimensionar', async () => {
        const input = await Sharp({
            create: { width: 4_001, height: 3_000, channels: 3, background: '#FFFFFF' },
        }).jpeg().toBuffer();
        await expect(preparePhoto(input)).rejects.toThrow('12 megapixels');
    });

    test('OCR comprime imagem grande e envia arquivo dentro do limite da API', async () => {
        const raw = randomFillSync(Buffer.alloc(1_600 * 1_200 * 3));
        const image = await Sharp(raw, { raw: { width: 1_600, height: 1_200, channels: 3 } }).png().toBuffer();
        const originalKey = process.env.OCR_KEY;
        process.env.OCR_KEY = 'fake-key';
        let uploaded: File | undefined;
        let reply: any;
        const fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (url: string, init?: RequestInit) => {
            if (url === 'https://cdn.discordapp.com/foto.png') {
                return new Response(image);
            }

            uploaded = (init!.body as FormData).get('file') as File;
            return new Response(JSON.stringify({
                IsErroredOnProcessing: false,
                ParsedResults: [{ ParsedText: 'Texto identificado' }],
            }), { headers: { 'Content-Type': 'application/json' } });
        }) as unknown as typeof fetch);

        try {
            await Ocr.run(null, {
                options: { getAttachment: () => ({ name: 'foto.png', size: image.length, url: 'https://cdn.discordapp.com/foto.png' }) },
                deferReply: async () => {},
                editReply: async (payload: unknown) => { reply = payload; },
            } as unknown as ChatInputCommandInteraction);

            expect(uploaded?.size).toBeLessThanOrEqual(1_024 * 1_024);
            expect(uploaded?.type).toBe('image/jpeg');
            expect(reply.embeds[0].toJSON().title).toBe('Texto identificado');
        } finally {
            fetchSpy.mockRestore();
            if (originalKey === undefined) {
                delete process.env.OCR_KEY;
            } else {
                process.env.OCR_KEY = originalKey;
            }
        }
    });

    test('OCR e localizar respeitam o mesmo limite de processamento simultâneo', async () => {
        const originalKey = process.env.OCR_KEY;
        process.env.OCR_KEY = 'fake-key';
        const release = tryAcquireImageJob();
        expect(release).not.toBeNull();

        try {
            for (const command of [Localizar, Ocr]) {
                let reply: any;
                let deferred = false;
                const interaction = {
                    options: { getAttachment: () => ({ name: 'foto.png', size: 100, url: 'https://cdn.discordapp.com/foto.png' }) },
                    reply: async (payload: unknown) => { reply = payload; },
                    deferReply: async () => { deferred = true; },
                } as unknown as ChatInputCommandInteraction;

                await command.run(null, interaction);
                expect(deferred).toBe(false);
                expect(reply.flags).toBe(64);
            }
        } finally {
            release?.();
            if (originalKey === undefined) {
                delete process.env.OCR_KEY;
            } else {
                process.env.OCR_KEY = originalKey;
            }
        }

        const next = tryAcquireImageJob();
        expect(next).not.toBeNull();
        next?.();
    });
});
