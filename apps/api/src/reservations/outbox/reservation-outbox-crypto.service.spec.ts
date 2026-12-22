import { randomBytes } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import type { ConfigService } from '@nestjs/config';
import { ReservationOutboxCryptoService } from './reservation-outbox-crypto.service.js';

function service(key = randomBytes(32).toString('hex')) {
  return new ReservationOutboxCryptoService({ getOrThrow: () => key } as unknown as ConfigService);
}

describe('H4 crypto', () => {
  it('roundtrips', () => {
    const s = service(); const data = s.encrypt('CODE', 'tenant-a', 'reservation-a');
    expect(data).not.toContain('CODE');
    expect(s.decrypt(data, 'tenant-a', 'reservation-a')).toBe('CODE');
  });
  it('uses random IVs', () => {
    const s = service();
    expect(s.encrypt('CODE', 'a', 'b')).not.toBe(s.encrypt('CODE', 'a', 'b'));
  });
  it('rejects wrong tenant, wrong reservation and key', () => {
    const s = service(); const data = s.encrypt('CODE', 'a', 'b');
    expect(() => s.decrypt(data, 'c', 'b')).toThrow();
    expect(() => s.decrypt(data, 'a', 'c')).toThrow();
    expect(() => service().decrypt(data, 'a', 'b')).toThrow();
  });
  it('rejects tampering', () => {
    const s = service(); const p = s.encrypt('CODE', 'a', 'b').split('.');
    const raw = Buffer.from(p[3], 'base64url'); raw[0] ^= 0xff;
    p[3] = raw.toString('base64url');
    expect(() => s.decrypt(p.join('.'), 'a', 'b')).toThrow();
  });
  it('rejects bad key / malformed payload', () => {
    expect(() => service('weak')).toThrow();
    expect(() => service().decrypt('bad', 'a', 'b')).toThrow();
  });
});
