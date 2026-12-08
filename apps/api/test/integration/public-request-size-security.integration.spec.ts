import {
    beforeEach,
    afterEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import {
    Controller,
    Post,
    Body,
} from '@nestjs/common';

import type { NestExpressApplication } from '@nestjs/platform-express';

import { Test } from '@nestjs/testing';
import { gzipSync } from 'node:zlib';
import { request as httpRequest } from 'node:http';

import request from 'supertest';

import { configureRequestBodyParsers } from '../../src/public-tenant/request-size/configure-request-body-parsers.js';
import { PUBLIC_REQUEST_BODY_LIMIT_BYTES } from '../../src/public-tenant/request-size/public-request-size.policy.js';

const controllerSpy = vi.fn();

@Controller('public/test-security')
class TestPublicSecurityController {

    @Post()
    create(@Body() body: unknown) {

        controllerSpy(body);

        return body;
    }
}

@Controller('publicity/test-security')
class TestNonPublicSecurityController {

    @Post()
    create(@Body() body: unknown) {

        return body;
    }
}

describe('Public Request Size Security Integration', () => {

    let app: NestExpressApplication;

    const endpoint = '/public/test-security';

    const limit = PUBLIC_REQUEST_BODY_LIMIT_BYTES;

    const payloadTooLargeResponse = {
        error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Request payload is too large.',
        },
    };

    function createJsonBody(size: number): string {

        const overhead = Buffer.byteLength(
            JSON.stringify({ data: '' }),
            'utf8',
        );

        return JSON.stringify({
            data: 'a'.repeat(size - overhead),
        });
    }

    async function sendRawBody(
        chunks: Buffer[],
        headers: Record<string, string>,
    ): Promise<{
        status: number;
        body: unknown;
    }> {

        const url = new URL(
            endpoint,
            await app.getUrl(),
        );

        return new Promise((resolve, reject) => {

            const req = httpRequest(
                url,
                {
                    method: 'POST',
                    headers,
                },
                (response) => {

                    const responseChunks: Buffer[] = [];

                    response.on('data', (chunk: Buffer) => {
                        responseChunks.push(chunk);
                    });

                    response.on('error', reject);

                    response.on('end', () => {

                        try {

                            const text = Buffer.concat(
                                responseChunks,
                            ).toString('utf8');

                            resolve({
                                status: response.statusCode ?? 0,
                                body: JSON.parse(text),
                            });

                        } catch (error) {
                            reject(error);
                        }
                    });
                },
            );

            req.on('error', reject);

            req.setTimeout(5000, () => {
                req.destroy(
                    new Error('HTTP request timed out'),
                );
            });

            for (const chunk of chunks) {
                req.write(chunk);
            }

            req.end();
        });
    }

    beforeEach(async () => {

        vi.clearAllMocks();

        const testingModule =
            await Test.createTestingModule({
                controllers: [
                    TestPublicSecurityController,
                    TestNonPublicSecurityController,
                ],
            }).compile();

        app = testingModule
            .createNestApplication<NestExpressApplication>({
                bodyParser: false,
            });

        configureRequestBodyParsers(app);

        await app.listen(0, '127.0.0.1');
    });

    afterEach(async () => {

        if (app) {
            await app.close();
        }
    });

    it('should accept a valid gzip-compressed JSON body', async () => {

        const body = {
            name: 'Atlas Rent A Car',
        };

        const compressedBody = gzipSync(
            Buffer.from(JSON.stringify(body)),
        );

        const response = await sendRawBody(
            [compressedBody],
            {
                'Content-Type': 'application/json',
                'Content-Encoding': 'gzip',
                'Content-Length': String(
                    compressedBody.length,
                ),
            },
        );

        expect(response.status).toBe(201);

        expect(response.body).toEqual(body);

        expect(controllerSpy)
            .toHaveBeenCalledExactlyOnceWith(body);
    });

    it('should enforce the size limit after gzip decompression', async () => {

        const body = createJsonBody(limit + 1);

        const compressedBody = gzipSync(
            Buffer.from(body),
        );

        expect(compressedBody.length)
            .toBeLessThan(limit);

        expect(Buffer.byteLength(body))
            .toBeGreaterThan(limit);

        const response = await sendRawBody(
            [compressedBody],
            {
                'Content-Type': 'application/json',
                'Content-Encoding': 'gzip',
                'Content-Length': String(
                    compressedBody.length,
                ),
            },
        );

        expect(response.status).toBe(413);

        expect(response.body)
            .toEqual(payloadTooLargeResponse);

        expect(controllerSpy)
            .not.toHaveBeenCalled();
    });

    it('should accept a valid chunked JSON request', async () => {

        const response = await sendRawBody(
            [
                Buffer.from('{"name":'),
                Buffer.from('"Atlas"}'),
            ],
            {
                'Content-Type': 'application/json',
                'Transfer-Encoding': 'chunked',
            },
        );

        expect(response.status).toBe(201);

        expect(response.body).toEqual({
            name: 'Atlas',
        });

        expect(controllerSpy)
            .toHaveBeenCalledTimes(1);
    });

    it('should accept a chunked JSON body exactly at the size limit', async () => {

        const body = Buffer.from(
            createJsonBody(limit),
        );

        const midpoint = Math.floor(
            body.length / 2,
        );

        const response = await sendRawBody(
            [
                body.subarray(0, midpoint),
                body.subarray(midpoint),
            ],
            {
                'Content-Type': 'application/json',
                'Transfer-Encoding': 'chunked',
            },
        );

        expect(response.status).toBe(201);

        expect(response.body)
            .toEqual(JSON.parse(body.toString()));

        expect(controllerSpy)
            .toHaveBeenCalledTimes(1);
    });

    it('should reject an oversized chunked request without Content-Length', async () => {

        const body = Buffer.from(
            createJsonBody(limit + 1),
        );

        const midpoint = Math.floor(
            body.length / 2,
        );

        const response = await sendRawBody(
            [
                body.subarray(0, midpoint),
                body.subarray(midpoint),
            ],
            {
                'Content-Type': 'application/json',
                'Transfer-Encoding': 'chunked',
            },
        );

        expect(response.status).toBe(413);

        expect(response.body)
            .toEqual(payloadTooLargeResponse);

        expect(controllerSpy)
            .not.toHaveBeenCalled();
    });

    it('should not apply public error handling to similar non-public paths', async () => {

        const body = createJsonBody(limit + 1);

        const response = await request(
            app.getHttpServer(),
        )
            .post('/publicity/test-security')
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(413);

        expect(response.body)
            .not.toEqual(payloadTooLargeResponse);

        expect(controllerSpy)
            .not.toHaveBeenCalled();
    });
});