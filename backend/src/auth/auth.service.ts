import { Injectable } from '@nestjs/common';
import type { User } from '../domain/user.js';
import { type ProfileView, ProfileViews } from '../profile/profile-views.js';
import { UserRepository } from '../repositories/user.repository.js';
import { type Challenge, ChallengeService } from './challenge.service.js';
import { type Session, SessionService } from './session.service.js';

export interface SignIn {
  session: Session;
  user: User;
}

/** Wallet sign-in: issue a challenge, then exchange the signed one for a session. */
@Injectable()
export class AuthService {
  constructor(
    private readonly challenges: ChallengeService,
    private readonly sessions: SessionService,
    private readonly users: UserRepository,
    private readonly views: ProfileViews,
  ) {}

  challenge(walletAddress: string): Promise<Challenge> {
    return this.challenges.create(walletAddress);
  }

  async signIn(signedTransaction: string): Promise<SignIn> {
    const walletAddress = await this.challenges.verify(signedTransaction);
    // Signing in is how a wallet gets a user row if it hasn't joined a circle yet.
    const user = await this.users.upsert({ walletAddress });
    const session = await this.sessions.issue(walletAddress);
    return { session, user };
  }

  /** The signed-in wallet and its profile, if it has one. */
  async me(walletAddress: string): Promise<{ walletAddress: string; profile: ProfileView | null }> {
    const profile = await this.users.findByWallet(walletAddress);
    return { walletAddress, profile: this.views.presentOrNull(profile) };
  }

  /** A user as the API returns it, with its avatar URL. */
  present(user: User): ProfileView {
    return this.views.present(user);
  }
}
