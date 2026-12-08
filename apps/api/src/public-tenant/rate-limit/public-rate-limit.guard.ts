import { Injectable } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import type { ThrottlerLimitDetail } from '@nestjs/throttler';
import type { Response } from 'express';

@Injectable()
export class PublicRateLimitGuard extends ThrottlerGuard {

    protected override generateKey(
        _context: ExecutionContext,
        tracker: string,  //Varsayılan HTTP davranışında istemcinin IP adresi.
        name: string,     //Rate Limiting politikasının adı
    ): string {
        return `public-api:${name}:${tracker}`; //Aynı IP adresi ve aynı politika kullanıldığı sürece endpoint değişse bile aynı anahtar oluşturulacak.
    }

    protected override async throwThrottlingException(
        context: ExecutionContext,
        throttlerLimitDetail: ThrottlerLimitDetail,
    ): Promise<void> {
        const response = context
            .switchToHttp()
            .getResponse<Response>();

        response.setHeader(
            'Retry-After',
            String(throttlerLimitDetail.timeToBlockExpire),
        );

        await super.throwThrottlingException(
            context,
            throttlerLimitDetail,
        );
    }
}