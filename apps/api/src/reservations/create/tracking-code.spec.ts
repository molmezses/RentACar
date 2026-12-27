import { describe, expect, it } from 'vitest';

import {
    generateTrackingCode,
    normalizeTrackingCode,
} from './tracking-code.js';

describe('generateTrackingCode', () => {

    it('generates a correctly formatted tracking code', () => {
        const code = generateTrackingCode();

        expect(code).toMatch(
            /^RC(?:-[0-9A-F]{4}){8}$/,
        );
    });

    it('preserves 32 hexadecimal characters', () => {
        const code = generateTrackingCode();

        const randomPart = code
            .slice(3)
            .replace(/-/g, '');

        expect(randomPart).toHaveLength(32);
    });

    it('generates a code that can be normalized', () => {
        const code = generateTrackingCode();

        expect(
            normalizeTrackingCode(code),
        ).toMatch(/^RC[0-9A-F]{32}$/);
    });
});

describe('normalizeTrackingCode', () => {

    const formattedCode =
        'RC-A3F8-9D21-7B6C-E490-2F8A-9C3E-5D71-B420';

    const normalizedCode =
        'RCA3F89D217B6CE4902F8A9C3E5D71B420';

    it('normalizes a formatted tracking code', () => {
        expect(
            normalizeTrackingCode(formattedCode),
        ).toBe(normalizedCode);
    });

    it('accepts lowercase tracking codes', () => {
        expect(
            normalizeTrackingCode(
                formattedCode.toLowerCase(),
            ),
        ).toBe(normalizedCode);
    });

    it('removes surrounding whitespace', () => {
        expect(
            normalizeTrackingCode(
                `  ${formattedCode}  `,
            ),
        ).toBe(normalizedCode);
    });

    it('accepts compact tracking codes', () => {
        expect(
            normalizeTrackingCode(normalizedCode),
        ).toBe(normalizedCode);
    });

    it('accepts lowercase compact tracking codes', () => {
        expect(
            normalizeTrackingCode(
                normalizedCode.toLowerCase(),
            ),
        ).toBe(normalizedCode);
    });

    it('normalizes an already normalized code consistently', () => {
        const normalized =
            normalizeTrackingCode(formattedCode);

        expect(
            normalizeTrackingCode(normalized),
        ).toBe(normalized);
    });

    it.each([
        null,
        undefined,
        123,
        {},
        [],
        '',
        '   ',
        'RC-1234',
        'RC-' + 'A'.repeat(32),
        'RX' + 'A'.repeat(32),
        'RC' + 'A'.repeat(31),
        'RC' + 'A'.repeat(33),
        'RC' + 'Z'.repeat(32),
        'RC' + 'A'.repeat(16) + ' ' + 'A'.repeat(16),
        'RC' + 'ﬀ'.repeat(16),
    ])('rejects invalid tracking codes: %o', (value) => {

        expect(
            normalizeTrackingCode(value),
        ).toBeNull();
    });
});