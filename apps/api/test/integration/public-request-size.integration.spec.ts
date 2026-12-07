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

import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';

import { configureRequestBodyParsers } from '../../src/public-tenant/request-size/configure-request-body-parsers.js';
import { PUBLIC_REQUEST_BODY_LIMIT_BYTES } from '../../src/public-tenant/request-size/public-request-size.policy.js';

const publicControllerSpy = vi.fn();

@Controller('public/test-body')
class TestPublicBodyController {

    @Post()
    create(@Body() body: unknown) {
        publicControllerSpy(body);
        return body;
    }
}

@Controller('test-non-public-body')
class TestNonPublicBodyController {

    @Post()
    create(@Body() body: unknown) {
        return body;
    }
}

describe('Public Request Size Integration', () => {

    let app: INestApplication;

    const publicEndpoint = '/public/test-body';
    const nonPublicEndpoint = '/test-non-public-body';

    const payloadTooLargeResponse = {
        error: {
            code: 'PAYLOAD_TOO_LARGE',
            message: 'Request payload is too large.',
        },
    };

    const validationErrorResponse = {
        error: {
            code: 'VALIDATION_ERROR',
            message: 'Request validation failed.',
        },
    };

    const clientErrorResponse = {
        error: {
            code: 'CLIENT_ERROR',
            message: 'The request could not be processed.',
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

    beforeEach(async () => {
        vi.clearAllMocks();

        const testingModule = await Test.createTestingModule({
            controllers: [
                TestPublicBodyController,
                TestNonPublicBodyController,
            ],
        }).compile();

        app = testingModule.createNestApplication({
            bodyParser: false,
        });

        configureRequestBodyParsers(app);

        await app.init();
    });

    afterEach(async () => {
        if (app) {
            await app.close();
        }
    });

    it('should accept a normal JSON request', async () => {

        const body = {
            name: 'Atlas Rent A Car',
        };

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .send(body)
            .expect(201);

        expect(response.body).toEqual(body);

        expect(publicControllerSpy)
            .toHaveBeenCalledExactlyOnceWith(body);
    });

    it('should accept a JSON body below the size limit', async () => {

        const body = createJsonBody(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES - 1,
        );

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(201);

        expect(response.body).toEqual(JSON.parse(body));
    });

    it('should accept a JSON body exactly at the size limit', async () => {

        const body = createJsonBody(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES,
        );

        expect(Buffer.byteLength(body, 'utf8'))
            .toBe(PUBLIC_REQUEST_BODY_LIMIT_BYTES);

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(201);

        expect(response.body).toEqual(JSON.parse(body));
    });

    it('should reject a JSON body one byte above the size limit', async () => {

        const body = createJsonBody(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES + 1,
        );

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(413);

        expect(response.body).toEqual(payloadTooLargeResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should reject a significantly oversized JSON body', async () => {

        const body = createJsonBody(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES * 2,
        );

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(413);

        expect(response.body).toEqual(payloadTooLargeResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should not expose oversized request contents', async () => {

        const body = JSON.stringify({
            sensitiveData: 'PRIVATE-DATA'.repeat(
                PUBLIC_REQUEST_BODY_LIMIT_BYTES,
            ),
        });

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(413);

        expect(response.text).not.toContain('PRIVATE-DATA');

        expect(response.body).toEqual(payloadTooLargeResponse);
    });

    it('should accept a normal URL-encoded request', async () => {

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .type('form')
            .send({
                name: 'Eda',
                city: 'Kirikkale',
            })
            .expect(201);

        expect(response.body).toEqual({
            name: 'Eda',
            city: 'Kirikkale',
        });
    });

    it('should accept a URL-encoded body exactly at the size limit', async () => {

        const body = 'data=' + 'a'.repeat(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES - 5,
        );

        expect(Buffer.byteLength(body, 'utf8'))
            .toBe(PUBLIC_REQUEST_BODY_LIMIT_BYTES);

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .type('form')
            .send(body)
            .expect(201);

        expect(response.body).toEqual({
            data: 'a'.repeat(
                PUBLIC_REQUEST_BODY_LIMIT_BYTES - 5,
            ),
        });
    });

    it('should reject an oversized URL-encoded body', async () => {

        const body = 'data=' + 'a'.repeat(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES - 4,
        );

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .type('form')
            .send(body)
            .expect(413);

        expect(response.body).toEqual(payloadTooLargeResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should preserve JSON parsing for non-public endpoints', async () => {

        const body = {
            name: 'Test Vehicle',
            brand: 'Toyota',
        };

        const response = await request(app.getHttpServer())
            .post(nonPublicEndpoint)
            .send(body)
            .expect(201);

        expect(response.body).toEqual(body);
    });

    it('should preserve URL-encoded parsing for non-public endpoints', async () => {

        const response = await request(app.getHttpServer())
            .post(nonPublicEndpoint)
            .type('form')
            .send({
                name: 'Test Vehicle',
            })
            .expect(201);

        expect(response.body).toEqual({
            name: 'Test Vehicle',
        });
    });

    it('should not apply the public error response to non-public endpoints', async () => {

        const body = createJsonBody(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES + 1,
        );

        const response = await request(app.getHttpServer())
            .post(nonPublicEndpoint)
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(413);

        expect(response.body).not.toEqual(
            payloadTooLargeResponse,
        );
    });

    it('should reject malformed public JSON with the public error format', async () => {

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send('{"name":')
            .expect(400);

        expect(response.body).toEqual(validationErrorResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should continue accepting valid requests after rejecting an oversized body', async () => {

        const oversizedBody = createJsonBody(
            PUBLIC_REQUEST_BODY_LIMIT_BYTES + 1,
        );

        await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send(oversizedBody)
            .expect(413);

        expect(publicControllerSpy).not.toHaveBeenCalled();

        const validBody = {
            name: 'Atlas Rent A Car',
        };

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .send(validBody)
            .expect(201);

        expect(response.body).toEqual(validBody);

        expect(publicControllerSpy)
            .toHaveBeenCalledExactlyOnceWith(validBody);
    });

    it('should not expose sensitive malformed JSON contents', async () => {

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send('{"password":"PRIVATE-SECRET",')
            .expect(400);

        expect(response.text).not.toContain('PRIVATE-SECRET');

        expect(response.body).toEqual(validationErrorResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should reject an unsupported charset', async () => {

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set(
                'Content-Type',
                'application/json; charset=iso-8859-1',
            )
            .send('{"name":"Atlas"}')
            .expect(415);

        expect(response.body).toEqual(clientErrorResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should reject an unsupported content encoding', async () => {

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .set('Content-Encoding', 'unsupported-encoding')
            .send('{"name":"Atlas"}')
            .expect(415);

        expect(response.body).toEqual(clientErrorResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should reject too many URL-encoded parameters', async () => {

        const body = Array.from(
            { length: 1001 },
            (_, index) => `field${index}=value`,
        ).join('&');

        expect(Buffer.byteLength(body, 'utf8'))
            .toBeLessThan(PUBLIC_REQUEST_BODY_LIMIT_BYTES);

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .type('form')
            .send(body)
            .expect(413);

        expect(response.body).toEqual(payloadTooLargeResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });

    it('should preserve malformed JSON handling for non-public endpoints', async () => {

        const response = await request(app.getHttpServer())
            .post(nonPublicEndpoint)
            .set('Content-Type', 'application/json')
            .send('{"name":')
            .expect(400);

        expect(response.body).not.toEqual(
            validationErrorResponse,
        );
    });

    it('should continue accepting valid requests after malformed JSON', async () => {

        await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send('{"name":')
            .expect(400);

        expect(publicControllerSpy).not.toHaveBeenCalled();

        const body = {
            name: 'Atlas Rent A Car',
        };

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .send(body)
            .expect(201);

        expect(response.body).toEqual(body);

        expect(publicControllerSpy)
            .toHaveBeenCalledExactlyOnceWith(body);
    });

    it('should calculate the request size in bytes instead of characters', async () => {

        const body = JSON.stringify({
            data: 'ş'.repeat(
                Math.floor(PUBLIC_REQUEST_BODY_LIMIT_BYTES / 2),
            ),
        });

        expect(body.length)
            .toBeLessThan(PUBLIC_REQUEST_BODY_LIMIT_BYTES);

        expect(Buffer.byteLength(body, 'utf8'))
            .toBeGreaterThan(PUBLIC_REQUEST_BODY_LIMIT_BYTES);

        const response = await request(app.getHttpServer())
            .post(publicEndpoint)
            .set('Content-Type', 'application/json')
            .send(body)
            .expect(413);

        expect(response.body).toEqual(payloadTooLargeResponse);

        expect(publicControllerSpy).not.toHaveBeenCalled();
    });
});