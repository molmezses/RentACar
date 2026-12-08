import {
    afterAll,
    beforeAll,
    describe,
    expect,
    it,
} from 'vitest';

import { Module } from '@nestjs/common';

import type { INestApplication } from '@nestjs/common';

import { Test } from '@nestjs/testing';

import {
    DocumentBuilder,
    SwaggerModule,
} from '@nestjs/swagger';

import type {
    OpenAPIObject,
    OperationObject,
    ResponseObject,
    SchemaObject,
    ParameterObject,
} from '@nestjs/swagger';

import { PrismaModule } from '../../src/prisma/prisma.module.js';

import { PublicTenantModule } from '../../src/public-tenant/public-tenant.module.js';

import { PublicTenantResolverService } from '../../src/public-tenant/public-tenant-resolver.service.js';

import { PublicCatalogService } from '../../src/public-tenant/public-catalog.service.js';

import { PublicErrorCode } from '../../src/public-tenant/errors/public-error-code.js';

@Module({})
class TestPrismaModule { }

describe('Public Catalog Swagger Contract', () => {

    let app: INestApplication;

    let document: OpenAPIObject;

    const endpoints = [
        {
            path: '/public/{slug}/tenant',
            schema: 'PublicTenantResponseDto',
            isArray: false,
        },
        {
            path: '/public/{slug}/locations',
            schema: 'PublicLocationResponseDto',
            isArray: true,
        },
        {
            path: '/public/{slug}/extra-services',
            schema: 'PublicExtraServiceResponseDto',
            isArray: true,
        },
    ];

    function getOperation(path: string): OperationObject {

        const operation = document.paths[path]?.get;

        if (!operation) {
            throw new Error(
                `Missing GET operation: ${path}`,
            );
        }

        return operation;
    }

    function getResponse(
        path: string,
        status: string,
    ): ResponseObject {

        const response =
            getOperation(path).responses[status];

        if (!response || '$ref' in response) {

            throw new Error(
                `Missing response: ${path} ${status}`,
            );
        }

        return response;
    }

    function getSchema(name: string): SchemaObject {

        const schema =
            document.components?.schemas?.[name];

        if (!schema || '$ref' in schema) {

            throw new Error(
                `Missing schema: ${name}`,
            );
        }

        return schema;
    }

    function getProperty(
        schemaName: string,
        propertyName: string,
    ): SchemaObject {

        const property =
            getSchema(schemaName)
                .properties?.[propertyName];

        if (!property || '$ref' in property) {

            throw new Error(
                `Missing property: ${schemaName}.${propertyName}`,
            );
        }

        return property;
    }

    beforeAll(async () => {

        const testingModule =
            await Test.createTestingModule({
                imports: [
                    PublicTenantModule,
                ],
            })
                .overrideModule(PrismaModule)
                .useModule(TestPrismaModule)
                .overrideProvider(
                    PublicTenantResolverService,
                )
                .useValue({})
                .overrideProvider(
                    PublicCatalogService,
                )
                .useValue({})
                .compile();

        app = testingModule.createNestApplication();

        await app.init();

        const config = new DocumentBuilder()
            .setTitle('RentACar API')
            .setVersion('1.0.0')
            .addBearerAuth()
            .build();

        document = SwaggerModule.createDocument(
            app,
            config,
        );
    });

    afterAll(async () => {

        await app?.close();
    });

    describe('Public endpoints', () => {

        it.each(endpoints)(
            'should document GET $path',
            ({ path }) => {

                expect(
                    document.paths[path]?.get,
                ).toBeDefined();
            },
        );

        it.each(endpoints)(
            'should document anonymous access for $path',
            ({ path }) => {

                expect(
                    getOperation(path).security,
                ).toEqual([]);
            },
        );

        it.each(endpoints)(
            'should document the public catalog tag for $path',
            ({ path }) => {

                expect(
                    getOperation(path).tags,
                ).toContain('Public Catalog');
            },
        );

        it.each(endpoints)(
            'should document the required slug parameter for $path',
            ({ path }) => {

                const parameters =
                    getOperation(path).parameters ?? [];

                const slug = parameters.find(
                    (parameter: ParameterObject | { $ref: string }): parameter is ParameterObject =>
                        !('$ref' in parameter) &&
                        parameter.name === 'slug' &&
                        parameter.in === 'path',
                );

                expect(slug).toMatchObject({
                    name: 'slug',
                    in: 'path',
                    required: true,
                    schema: {
                        type: 'string',
                        pattern:
                            '^[a-z0-9]+(?:-[a-z0-9]+)*$',
                    },
                });
            },
        );

        it.each(endpoints)(
            'should document the correct success response for $path',
            ({ path, schema, isArray }) => {

                const response =
                    getResponse(path, '200');

                const responseSchema =
                    response.content?.[
                        'application/json'
                    ]?.schema;

                const reference = {
                    $ref:
                        `#/components/schemas/${schema}`,
                };

                if (isArray) {

                    expect(responseSchema).toEqual({
                        type: 'array',
                        items: reference,
                    });

                } else {

                    expect(responseSchema)
                        .toEqual(reference);
                }
            },
        );
    });

    describe('Public error responses', () => {

        const statuses = [
            '400',
            '404',
            '413',
            '415',
            '429',
            '500',
        ];

        for (const endpoint of endpoints) {

            it.each(statuses)(
                `should document HTTP %s for ${endpoint.path}`,
                (status) => {

                    const response = getResponse(
                        endpoint.path,
                        status,
                    );

                    expect(
                        response.content?.[
                            'application/json'
                        ]?.schema,
                    ).toEqual({
                        $ref:
                            '#/components/schemas/PublicErrorResponseDto',
                    });
                },
            );
        }

        it.each(endpoints)(
            'should document Retry-After for $path',
            ({ path }) => {

                const response =
                    getResponse(path, '429');

                expect(
                    response.headers?.['Retry-After'],
                ).toMatchObject({
                    schema: {
                        type: 'integer',
                        minimum: 0,
                    },
                });
            },
        );

        it.each(endpoints)(
            'should not document authentication errors for $path',
            ({ path }) => {

                const responses =
                    getOperation(path).responses;

                expect(responses['401'])
                    .toBeUndefined();

                expect(responses['403'])
                    .toBeUndefined();
            },
        );
    });

    describe('PublicTenantResponseDto schema', () => {

        it('should expose only public tenant fields', () => {

            const schema =
                getSchema('PublicTenantResponseDto');

            expect(
                Object.keys(
                    schema.properties ?? {},
                ).sort(),
            ).toEqual([
                'slug',
                'name',
                'timeZone',
            ].sort());
        });

        it('should require all public tenant fields', () => {

            const schema =
                getSchema('PublicTenantResponseDto');

            expect(
                [...(schema.required ?? [])].sort(),
            ).toEqual([
                'slug',
                'name',
                'timeZone',
            ].sort());
        });

        it.each([
            'slug',
            'name',
            'timeZone',
        ])('should document %s as a string', (
            property,
        ) => {

            expect(
                getProperty(
                    'PublicTenantResponseDto',
                    property,
                ).type,
            ).toBe('string');
        });
    });

    describe('PublicLocationResponseDto schema', () => {

        const schemaName =
            'PublicLocationResponseDto';

        const expectedFields = [
            'id',
            'name',
            'type',
            'address',
            'allowsPickup',
            'allowsReturn',
            'timeZone',
        ];

        it('should expose only public location fields', () => {

            expect(
                Object.keys(
                    getSchema(schemaName)
                        .properties ?? {},
                ).sort(),
            ).toEqual(
                [...expectedFields].sort(),
            );
        });

        it('should require all public location fields', () => {

            expect(
                [
                    ...(getSchema(schemaName)
                        .required ?? []),
                ].sort(),
            ).toEqual(
                [...expectedFields].sort(),
            );
        });

        it.each([
            'address',
            'timeZone',
        ])('should document %s as a nullable string', (
            property,
        ) => {

            expect(
                getProperty(schemaName, property),
            ).toMatchObject({
                type: 'string',
                nullable: true,
            });
        });

        it.each([
            'allowsPickup',
            'allowsReturn',
        ])('should document %s as a boolean', (
            property,
        ) => {

            expect(
                getProperty(
                    schemaName,
                    property,
                ).type,
            ).toBe('boolean');
        });

        it('should document all supported location types', () => {

            expect(
                getProperty(schemaName, 'type').enum,
            ).toEqual(
                expect.arrayContaining([
                    'BRANCH',
                    'AIRPORT',
                    'HOTEL',
                    'OTHER',
                ]),
            );
        });
    });

    describe('PublicExtraServiceResponseDto schema', () => {

        const schemaName =
            'PublicExtraServiceResponseDto';

        const expectedFields = [
            'id',
            'name',
            'description',
            'pricingType',
            'price',
            'currency',
            'maxQuantity',
        ];

        it('should expose only public extra service fields', () => {

            expect(
                Object.keys(
                    getSchema(schemaName)
                        .properties ?? {},
                ).sort(),
            ).toEqual(
                [...expectedFields].sort(),
            );
        });

        it('should require all public extra service fields', () => {

            expect(
                [
                    ...(getSchema(schemaName)
                        .required ?? []),
                ].sort(),
            ).toEqual(
                [...expectedFields].sort(),
            );
        });

        it('should document price as a decimal string', () => {

            expect(
                getProperty(schemaName, 'price'),
            ).toMatchObject({
                type: 'string',
                example: '150.00',
            });
        });

        it('should document description as a nullable string', () => {

            expect(
                getProperty(schemaName, 'description'),
            ).toMatchObject({
                type: 'string',
                nullable: true,
            });
        });

        it('should document maxQuantity as a positive integer', () => {

            expect(
                getProperty(schemaName, 'maxQuantity'),
            ).toMatchObject({
                type: 'integer',
                minimum: 1,
            });
        });

        it('should document supported pricing types', () => {

            expect(
                getProperty(
                    schemaName,
                    'pricingType',
                ).enum,
            ).toEqual(
                expect.arrayContaining([
                    'PER_DAY',
                    'FIXED',
                ]),
            );
        });

        it('should document supported currencies', () => {

            expect(
                getProperty(
                    schemaName,
                    'currency',
                ).enum,
            ).toEqual(
                expect.arrayContaining([
                    'TRY',
                    'USD',
                    'EUR',
                ]),
            );
        });
    });

    describe('PublicErrorResponseDto schema', () => {

        it('should expose only the error envelope', () => {

            const schema =
                getSchema('PublicErrorResponseDto');

            expect(
                Object.keys(schema.properties ?? {}),
            ).toEqual(['error']);

            expect(schema.required)
                .toEqual(['error']);
        });

        it('should reference PublicErrorDto', () => {

            const schema =
                getSchema('PublicErrorResponseDto');

            expect(schema.properties?.['error'])
                .toMatchObject({
                    allOf: [
                        {
                            $ref: '#/components/schemas/PublicErrorDto',
                        },
                    ],
                    nullable: false,
                });
        });

        it('should expose only error code and message', () => {

            const schema =
                getSchema('PublicErrorDto');

            expect(
                Object.keys(
                    schema.properties ?? {},
                ).sort(),
            ).toEqual([
                'code',
                'message',
            ]);
        });

        it('should require error code and message', () => {

            expect(
                [
                    ...(getSchema('PublicErrorDto')
                        .required ?? []),
                ].sort(),
            ).toEqual([
                'code',
                'message',
            ]);
        });

        it('should document all public error codes', () => {

            const property = getProperty(
                'PublicErrorDto',
                'code',
            );

            expect(
                property.enum,
            ).toHaveLength(
                Object.values(PublicErrorCode).length,
            );

            expect(
                property.enum,
            ).toEqual(
                expect.arrayContaining(
                    Object.values(PublicErrorCode),
                ),
            );
        });

        it('should document the correct public error message example', () => {

            expect(
                getProperty(
                    'PublicErrorDto',
                    'message',
                ),
            ).toMatchObject({
                type: 'string',
                example: 'Resource not found.',
            });
        });
    });
});