import {
    beforeEach,
    describe,
    expect,
    it,
    vi,
} from 'vitest';

import type { NestExpressApplication } from '@nestjs/platform-express';

import { configureTrustedProxy } from './configure-trusted-proxy.js';

describe('configureTrustedProxy', () => {

    const app = {
        set: vi.fn(),
    };

    beforeEach(() => {
        vi.clearAllMocks();
    });

    it('should explicitly disable trust proxy', () => {

        configureTrustedProxy(
            app as unknown as NestExpressApplication,
        );

        expect(app.set)
            .toHaveBeenCalledExactlyOnceWith(
                'trust proxy',
                false,
            );
    });

    it('should not enable unrestricted proxy trust', () => {

        configureTrustedProxy(
            app as unknown as NestExpressApplication,
        );

        expect(app.set)
            .not.toHaveBeenCalledWith(
                'trust proxy',
                true,
            );
    });
});