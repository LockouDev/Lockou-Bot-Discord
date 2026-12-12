import { afterEach, describe, expect, spyOn, test } from 'bun:test';
import type { ChatInputCommandInteraction } from 'discord.js';
import Sharp from 'sharp';
import Command, { buildLocationEmbed } from '../Commands/Utilidades/localizar';
import {
    MAX_IMAGE_BYTES,
    downloadPhoto,
    getLocationError,
    locatePhoto,
    parseVisualLocation,
} from '../Services/PhotoLocation';

const visualResponse = {
    identified: true,
    country: 'França',
    region: 'Île-de-France',
    city: 'Paris',
    landmark: 'Torre Eiffel',
    latitude: 48.8584,
    longitude: 2.2945,
    confidence: 'alta',
    clues: ['Torre Eiffel visível'],
    explanation: 'O monumento indica Paris',
};

afterEach(() => {
    // Restore fetch after network-isolated tests
    fetchSpy?.mockRestore();
    fetchSpy = undefined;
});

let fetchSpy: ReturnType<typeof spyOn<typeof globalThis, 'fetch'>> | undefined;

describe('/localizar', () => {
    test.each([200, 503])('inclui a imagem como anexo no embed quando a API retorna %s', async (status) => {
        const image = await Sharp({
            create: { width: 100, height: 80, channels: 3, background: '#FFFFFF' },
        }).png().toBuffer();
        const attachment = { name: 'foto.png', size: image.length, url: 'https://cdn.discordapp.com/foto.png' };
        let apiRequests = 0;

        fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (url: string | URL | Request) => {
            if (String(url) === attachment.url) {
                return new Response(image);
            }

            apiRequests++;
            return new Response(JSON.stringify(status === 200
                ? { candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(visualResponse) }] } }] }
                : { error: { code: 503, message: 'Unavailable', status: 'UNAVAILABLE' } }), {
                status,
                headers: { 'Content-Type': 'application/json' },
            });
        }) as unknown as typeof fetch);

        let reply: any;
        const interaction = {
            options: { getAttachment: () => attachment },
            deferReply: async () => {},
            editReply: async (payload: unknown) => { reply = payload; },
        } as unknown as ChatInputCommandInteraction;

        await Command.run(null, interaction);

        expect(reply.embeds[0].toJSON().image.url).toBe('attachment://localizar-imagem.jpg');
        expect(reply.files[0].name).toBe('localizar-imagem.jpg');
        expect(reply.embeds[0].toJSON().title).toBe(status === 200
            ? 'Localização provável'
            : 'Não foi possível localizar a imagem');
        expect(apiRequests).toBe(status === 200 ? 1 : 3);
    });

    test('recupera de HTTP 503 usando outro modelo e a mesma imagem reduzida', async () => {
        const image = await Sharp({
            create: { width: 100, height: 80, channels: 3, background: '#FFFFFF' },
        }).png().toBuffer();
        const requests: Array<{ model: string; image: string }> = [];

        fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async (url: string, init?: RequestInit) => {
            const body = JSON.parse(String(init?.body));
            requests.push({ model: url, image: body.contents[0].parts[0].inlineData.data });

            if (requests.length === 1) {
                return new Response(JSON.stringify({ error: { code: 503, message: 'Busy', status: 'UNAVAILABLE' } }), {
                    status: 503,
                    headers: { 'Content-Type': 'application/json' },
                });
            }

            return new Response(JSON.stringify({
                candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(visualResponse) }] } }],
            }), { headers: { 'Content-Type': 'application/json' } });
        }) as unknown as typeof fetch);

        const result = await locatePhoto(image, 'fake-key');
        expect(result.city).toBe('Paris');
        expect(requests).toHaveLength(2);
        expect(requests[0].model).not.toBe(requests[1].model);
        expect(requests[0].image).toBe(requests[1].image);
    });

    test.each([403, 429])('não repete requisições quando a API retorna %s', async (status) => {
        const image = await Sharp({
            create: { width: 20, height: 20, channels: 3, background: '#FFFFFF' },
        }).jpeg().toBuffer();

        fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async () => new Response(JSON.stringify({
            error: { code: status, message: 'Denied', status: status === 429 ? 'RESOURCE_EXHAUSTED' : 'PERMISSION_DENIED' },
        }), { status, headers: { 'Content-Type': 'application/json' } })) as unknown as typeof fetch);

        await expect(locatePhoto(image, 'fake-key')).rejects.toMatchObject({ status });
        expect(fetchSpy).toHaveBeenCalledTimes(1);
    });

    test('registra o nome e o anexo obrigatório', () => {
        const data = Command.data.toJSON();
        expect(data.name).toBe('localizar');
        expect(data.options?.[0]).toMatchObject({ name: 'imagem', type: 11, required: true });
    });

    test('remove coordenadas fora dos limites e não inventa local quando não identificado', () => {
        const invalidCoordinates = parseVisualLocation(JSON.stringify({ ...visualResponse, latitude: 190 }));
        expect(invalidCoordinates.latitude).toBeNull();
        expect(invalidCoordinates.longitude).toBeNull();

        const unknown = parseVisualLocation(JSON.stringify({ ...visualResponse, identified: false }));
        expect(unknown.city).toBeNull();
        expect(unknown.latitude).toBeNull();
        expect(buildLocationEmbed(unknown).toJSON().title).toBe('Local não identificado');
    });

    test('não aceita resultado sem pistas nem JSON incompleto', () => {
        const result = parseVisualLocation(JSON.stringify({ ...visualResponse, clues: [] }));
        expect(result.identified).toBe(false);
        expect(() => parseVisualLocation('{}')).toThrow();
        expect(() => parseVisualLocation('texto inválido')).toThrow();
    });

    test('processa imagem real em memória e valida a resposta da API simulada', async () => {
        const image = await Sharp({
            create: { width: 100, height: 80, channels: 3, background: '#FFFFFF' },
        }).png().toBuffer();

        fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async () => new Response(JSON.stringify({
            candidates: [{ content: { role: 'model', parts: [{ text: JSON.stringify(visualResponse) }] } }],
        }), { headers: { 'Content-Type': 'application/json' } })) as unknown as typeof fetch);

        const result = await locatePhoto(image, 'fake-key');
        const embed = buildLocationEmbed(result).toJSON();
        expect(result.city).toBe('Paris');
        expect(result.source).toBe('visual');
        expect(embed.fields?.some((field) => field.value.includes('google.com/maps/search/'))).toBe(true);
        expect(embed.footer?.text).toContain('Pode estar incorreta');
    });

    test('recusa arquivo que não é imagem antes de consultar Gemini', async () => {
        fetchSpy = spyOn(globalThis, 'fetch');
        await expect(locatePhoto(Buffer.from('não é uma imagem'), 'fake-key')).rejects.toThrow('Não foi possível ler');
        expect(fetchSpy).not.toHaveBeenCalled();
    });

    test('extrai GPS do arquivo sem chave nem chamada ao Gemini', async () => {
        const jpeg = await Sharp({
            create: { width: 20, height: 20, channels: 3, background: '#FFFFFF' },
        }).jpeg().toBuffer();
        const tiff = Buffer.alloc(128);
        tiff.write('II', 0);
        tiff.writeUInt16LE(42, 2);
        tiff.writeUInt32LE(8, 4);
        tiff.writeUInt16LE(1, 8);
        tiff.writeUInt16LE(0x8825, 10);
        tiff.writeUInt16LE(4, 12);
        tiff.writeUInt32LE(1, 14);
        tiff.writeUInt32LE(26, 18);
        tiff.writeUInt16LE(4, 26);

        // A minimal EXIF GPS IFD for synthetic coordinates 48.5 N, 2.25 E
        for (const [index, tag, value] of [[0, 1, 78], [2, 3, 69]]) {
            const offset = 28 + index * 12;
            tiff.writeUInt16LE(tag, offset);
            tiff.writeUInt16LE(2, offset + 2);
            tiff.writeUInt32LE(2, offset + 4);
            tiff[offset + 8] = value;
        }

        for (const [index, tag, values] of [[1, 2, [48, 30, 0]], [3, 4, [2, 15, 0]]] as const) {
            const offset = 28 + index * 12;
            const rationalOffset = index === 1 ? 80 : 104;
            tiff.writeUInt16LE(tag, offset);
            tiff.writeUInt16LE(5, offset + 2);
            tiff.writeUInt32LE(3, offset + 4);
            tiff.writeUInt32LE(rationalOffset, offset + 8);

            values.forEach((value, part) => {
                tiff.writeUInt32LE(value, rationalOffset + part * 8);
                tiff.writeUInt32LE(1, rationalOffset + part * 8 + 4);
            });
        }

        const payload = Buffer.concat([Buffer.from('Exif\0\0'), tiff]);
        const marker = Buffer.from([0xFF, 0xE1, 0, 0]);
        marker.writeUInt16BE(payload.length + 2, 2);
        const image = Buffer.concat([jpeg.subarray(0, 2), marker, payload, jpeg.subarray(2)]);
        fetchSpy = spyOn(globalThis, 'fetch');
        const result = await locatePhoto(image, '');

        expect(result.source).toBe('gps');
        expect(result.latitude).toBeCloseTo(48.5);
        expect(result.longitude).toBeCloseTo(2.25);
        expect(fetchSpy).not.toHaveBeenCalled();
        expect(buildLocationEmbed(result).toJSON().title).toBe('Localização nos metadados');
    });

    test('interrompe download que excede o limite real de bytes', async () => {
        fetchSpy = spyOn(globalThis, 'fetch').mockImplementation((async () => new Response(
            new Uint8Array(MAX_IMAGE_BYTES + 1),
        )) as unknown as typeof fetch);
        await expect(downloadPhoto('https://cdn.discordapp.com/attachments/test')).rejects.toThrow('até 10 MB');
    });

    test('oculta detalhes do provedor e distingue falha de cota', () => {
        expect(getLocationError({ status: 429, message: 'private request details' })).toContain('cota');
        expect(getLocationError({ status: 503 })).toContain('indisponível');
        expect(getLocationError(new Error('private request details'))).not.toContain('private');
    });
});
