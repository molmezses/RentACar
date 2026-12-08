export const PUBLIC_TENANT_RATE_LIMIT_POLICY = {
    name: 'public-tenant',
    ttl: 60_000,
    limit: 5000,
    blockDuration: 60_000,
} as const;