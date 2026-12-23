import { Global, Module } from '@nestjs/common';
import { DatabaseHealth } from '../health/database-health.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { AuthChallengeRepository } from '../repositories/auth-challenge.repository.js';
import { ChainEventRepository } from '../repositories/chain-event.repository.js';
import { CircleRepository } from '../repositories/circle.repository.js';
import { ContributionRepository } from '../repositories/contribution.repository.js';
import { CycleRepository } from '../repositories/cycle.repository.js';
import { IndexerCursorRepository } from '../repositories/indexer-cursor.repository.js';
import { InviteRepository } from '../repositories/invite.repository.js';
import { MemberRepository } from '../repositories/member.repository.js';
import { Transactor } from '../repositories/transactor.js';
import { UserRepository } from '../repositories/user.repository.js';
import { PrismaAuthChallengeRepository } from './prisma/prisma-auth-challenge.repository.js';
import { PrismaChainEventRepository } from './prisma/prisma-chain-event.repository.js';
import { PrismaCircleRepository } from './prisma/prisma-circle.repository.js';
import { PrismaContributionRepository } from './prisma/prisma-contribution.repository.js';
import { PrismaDatabaseHealth } from './prisma/prisma-database-health.js';
import { PrismaCycleRepository } from './prisma/prisma-cycle.repository.js';
import { PrismaIndexerCursorRepository } from './prisma/prisma-indexer-cursor.repository.js';
import { PrismaInviteRepository } from './prisma/prisma-invite.repository.js';
import { PrismaMemberRepository } from './prisma/prisma-member.repository.js';
import { PrismaTransactor } from './prisma/prisma-transactor.js';
import { PrismaUserRepository } from './prisma/prisma-user.repository.js';

/**
 * Binds every repository interface to its Prisma implementation. This is the
 * only place that decides how data is stored: swapping the database means
 * swapping these bindings, and tests bind in-memory fakes instead.
 */
@Global()
@Module({
  imports: [PrismaModule],
  providers: [
    { provide: CircleRepository, useClass: PrismaCircleRepository },
    { provide: MemberRepository, useClass: PrismaMemberRepository },
    { provide: CycleRepository, useClass: PrismaCycleRepository },
    { provide: ContributionRepository, useClass: PrismaContributionRepository },
    { provide: ChainEventRepository, useClass: PrismaChainEventRepository },
    { provide: UserRepository, useClass: PrismaUserRepository },
    { provide: IndexerCursorRepository, useClass: PrismaIndexerCursorRepository },
    { provide: AuthChallengeRepository, useClass: PrismaAuthChallengeRepository },
    { provide: InviteRepository, useClass: PrismaInviteRepository },
    { provide: Transactor, useClass: PrismaTransactor },
    { provide: DatabaseHealth, useClass: PrismaDatabaseHealth },
  ],
  exports: [
    CircleRepository,
    MemberRepository,
    CycleRepository,
    ContributionRepository,
    ChainEventRepository,
    UserRepository,
    IndexerCursorRepository,
    AuthChallengeRepository,
    InviteRepository,
    Transactor,
    DatabaseHealth,
  ],
})
export class PersistenceModule {}
