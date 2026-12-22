import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

@Injectable()
export class ReservationOutboxCryptoService {
  private readonly key: Buffer;

  constructor(config: ConfigService) {
    const keyHex = config.getOrThrow<string>('RESERVATION_OUTBOX_ENCRYPTION_KEY_V1');
    if (!/^[0-9a-fA-F]{64}$/.test(keyHex)) {
      throw new Error('Invalid reservation outbox encryption key.');
    }
    this.key = Buffer.from(keyHex, 'hex');
  }

  private aad(tenantId: string, reservationId: string): Buffer {
    if (!tenantId || !reservationId) throw new Error('Missing encryption context.');
    return Buffer.from(JSON.stringify([tenantId, reservationId]), 'utf8');
  }

  encrypt(plaintext: string, tenantId: string, reservationId: string): string {
    if (!plaintext) throw new Error('Empty reservation payload.');
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, iv);
    cipher.setAAD(this.aad(tenantId, reservationId));
    const ciphertext = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return ['v1', iv.toString('base64url'), tag.toString('base64url'),
      ciphertext.toString('base64url')].join('.');
  }

  decrypt(encrypted: string, tenantId: string, reservationId: string): string {
    const parts = encrypted.split('.');
    if (parts.length !== 4 || parts[0] !== 'v1' ||
      !parts.slice(1).every((part) => /^[A-Za-z0-9_-]+$/.test(part))) {
      throw new Error('Invalid encrypted payload.');
    }
    const iv = Buffer.from(parts[1], 'base64url');
    const tag = Buffer.from(parts[2], 'base64url');
    const ciphertext = Buffer.from(parts[3], 'base64url');
    if (iv.length !== 12 || tag.length !== 16 || ciphertext.length === 0) {
      throw new Error('Invalid encrypted payload.');
    }
    const decipher = createDecipheriv('aes-256-gcm', this.key, iv);
    decipher.setAAD(this.aad(tenantId, reservationId));
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(ciphertext), decipher.final()]).toString('utf8');
  }
}
