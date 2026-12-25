import type { INestApplication } from '@nestjs/common';
import type { Keypair } from '@stellar/stellar-sdk';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { SESSION_COOKIE } from '../../src/auth/auth.constants.js';
import { signChallenge } from './auth.js';

/**
 * Signs the wallet in through the real challenge → sign → verify flow and
 * returns the `Cookie` header value to send on later requests.
 */
export async function signIn(app: INestApplication<App>, wallet: Keypair): Promise<string> {
  const { body } = await request(app.getHttpServer())
    .post('/v1/auth/challenge')
    .send({ address: wallet.publicKey() })
    .expect(200);
  const response = await request(app.getHttpServer())
    .post('/v1/auth/verify')
    .send({ transaction: signChallenge(body.transaction, wallet) })
    .expect(200);
  const cookies = response.headers['set-cookie'] as unknown as string[] | undefined;
  const cookie = cookies?.find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!cookie) throw new Error('no session cookie was set');
  return cookie.split(';')[0];
}
