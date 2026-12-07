import { json, urlencoded } from 'express';
import { PUBLIC_REQUEST_BODY_LIMIT_BYTES } from './public-request-size.policy.js';

export function createPublicBodyParsers() {
    return [
        json({
            limit: PUBLIC_REQUEST_BODY_LIMIT_BYTES,
        }),
        urlencoded({
            extended: true,
            limit: PUBLIC_REQUEST_BODY_LIMIT_BYTES,
        }),
    ];
}