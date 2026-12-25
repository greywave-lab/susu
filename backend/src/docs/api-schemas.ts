import { z } from 'zod';

// Response shapes for the OpenAPI document (GET /docs). They describe what
// the controllers return and are used only for documentation: the domain
// types in src/domain stay the source of truth. Dates are ISO 8601 strings
// on the wire; token amounts are decimal strings because contracts use i128.

const accountAddress = z.string().meta({
  description: 'Stellar account address (G...)',
  example: 'GDMVDJJ5DS6LR4AV3ZLFWDIGGFRIJIRWY6JJXPYEO2F2SW4CD5XIIQED',
});
const contractAddress = z.string().meta({
  description: 'Stellar contract address (C...)',
  example: 'CBLOTTPHB3H7PWC6TLE7WDQXHBO5PCLPIZ7TQSAEOSGKVNLSMO5F2ZTV',
});
const amount = z.string().meta({
  description: 'Token amount in its smallest unit, as a decimal string',
  example: '1000000000',
});
const timestamp = z.iso.datetime();

export const userSchema = z
  .object({
    walletAddress: accountAddress,
    displayName: z.string().nullable(),
    avatarPath: z.string().nullable().meta({ description: 'Avatar path in Supabase Storage' }),
    avatarUrl: z
      .url()
      .nullable()
      .meta({ description: 'Public URL of the avatar, or null when there is none' }),
    createdAt: timestamp,
    updatedAt: timestamp,
  })
  .meta({ id: 'User' });

export const circleSchema = z
  .object({
    address: contractAddress.meta({ description: 'The group contract address (C...)' }),
    factoryAddress: contractAddress,
    initiatorAddress: accountAddress,
    tokenAddress: contractAddress,
    contributionAmount: amount,
    cycleDuration: z.number().int().meta({ description: 'Seconds per cycle' }),
    maxMembers: z.number().int(),
    status: z.enum(['forming', 'active', 'completed']),
    currentCycle: z
      .number()
      .int()
      .meta({ description: 'Cycle in progress, from 1. 0 while forming' }),
    memberCount: z.number().int(),
    startedAt: timestamp.nullable(),
    completedAt: timestamp.nullable(),
    createdLedger: z.number().int(),
    createdAt: timestamp,
    firstDue: timestamp
      .nullable()
      .meta({ description: "When cycle 1's contributions are due, if the initiator set a date" }),
    inviteOnly: z.boolean().meta({
      description:
        'Only invited wallets may join. Membership and amounts are still public on-chain',
    }),
  })
  .meta({ id: 'Circle' });

export const inviteSchema = z
  .object({ walletAddress: accountAddress, invitedAt: timestamp })
  .meta({ id: 'Invite' });

export const memberSchema = z
  .object({
    circleAddress: contractAddress,
    walletAddress: accountAddress,
    position: z.number().int().meta({ description: 'Place in the payout rotation, from 0' }),
    stake: amount.meta({ description: 'Stake still held by the contract' }),
    paidOut: z.boolean(),
    missedCount: z.number().int(),
    joinedAt: timestamp,
  })
  .meta({ id: 'Member' });

export const cycleSchema = z
  .object({
    circleAddress: contractAddress,
    number: z.number().int().meta({ description: 'From 1' }),
    recipientAddress: accountAddress,
    deadline: timestamp,
    contributions: z.number().int().meta({ description: 'How many members have paid' }),
    settled: z.boolean(),
    payout: amount.meta({ description: 'Paid to the recipient. "0" until settled' }),
    settledAt: timestamp.nullable(),
  })
  .meta({ id: 'Cycle' });

export const groupDetailSchema = circleSchema
  .extend({
    members: z.array(memberSchema).meta({ description: 'In rotation order' }),
    cycles: z.array(cycleSchema),
  })
  .meta({ id: 'GroupDetail' });

export const chainEventSchema = z
  .object({
    contractAddress,
    circleAddress: contractAddress.nullable(),
    name: z.string().meta({ description: 'Event name', example: 'member_joined' }),
    ledger: z.number().int(),
    ledgerClosedAt: timestamp,
    txHash: z.string(),
    eventIndex: z.number().int().meta({ description: 'Position within the transaction' }),
    topics: z.unknown().meta({ description: 'Remaining topics, decoded to JSON' }),
    data: z.unknown().meta({ description: 'Event data, decoded to JSON' }),
  })
  .meta({ id: 'ChainEvent' });

export const reputationSchema = z
  .object({
    circlesJoined: z.number().int().meta({ description: 'Circles the wallet is a member of' }),
    circlesCompleted: z
      .number()
      .int()
      .meta({ description: 'Of those, circles that ran to completion' }),
    cyclesCompleted: z.number().int().meta({ description: 'Settled cycles the wallet paid into' }),
    contributionsMade: z.number().int().meta({ description: 'Contributions paid, in all circles' }),
    missedPayments: z
      .number()
      .int()
      .meta({ description: 'Cycles the wallet failed to pay for (covered from its stake)' }),
    payoutsReceived: z.number().int().meta({ description: 'Circles that paid the wallet its pot' }),
  })
  .meta({ id: 'Reputation' });

export const walletOverviewSchema = z
  .object({
    walletAddress: accountAddress,
    profile: userSchema.nullable(),
    circles: z
      .array(circleSchema.extend({ membership: memberSchema }))
      .meta({ description: 'Circles the wallet belongs to, with its standing in each' }),
    createdCircles: z.array(circleSchema),
    groupContractIds: z.array(contractAddress).meta({
      description: 'Every group contract the wallet belongs to or created, newest first',
    }),
    reputation: reputationSchema,
  })
  .meta({ id: 'WalletOverview' });

export const avatarUploadSchema = z
  .object({
    uploadUrl: z.url().meta({
      description: 'PUT the image here with its Content-Type header. No credentials needed',
    }),
    path: z.string().meta({
      description: 'Where the image will be stored. Send it to POST /v1/me/avatar once uploaded',
      example:
        'avatars/GDMVDJJ5DS6LR4AV3ZLFWDIGGFRIJIRWY6JJXPYEO2F2SW4CD5XIIQED/0f8fad5b-d9cb-469f-a165-70867728950e.png',
    }),
    token: z.string().meta({ description: 'The upload token in uploadUrl (for supabase-js)' }),
    expiresAt: timestamp,
  })
  .meta({ id: 'AvatarUpload' });

export const challengeSchema = z
  .object({
    transaction: z
      .string()
      .meta({ description: 'Challenge transaction for the wallet to sign, base64 XDR' }),
    networkPassphrase: z.string().meta({ example: 'Test SDF Network ; September 2015' }),
    expiresAt: timestamp,
  })
  .meta({ id: 'AuthChallenge' });

export const signedInSchema = z
  .object({
    walletAddress: accountAddress,
    profile: userSchema,
    expiresAt: timestamp.meta({ description: 'When the session cookie expires' }),
  })
  .meta({ id: 'SignedIn' });

export const sessionSchema = z
  .object({ walletAddress: accountAddress, profile: userSchema.nullable() })
  .meta({ id: 'Session' });

export const errorSchema = z
  .object({
    statusCode: z.number().int(),
    error: z.string().meta({ example: 'Bad Request' }),
    message: z.string(),
    errors: z
      .array(z.object({ path: z.string(), message: z.string() }))
      .optional()
      .meta({ description: 'Field-level problems, on validation errors (400)' }),
  })
  .meta({ id: 'Error' });

const indicator = z.record(z.string(), z.object({ status: z.string() }).loose());

export const healthSchema = z
  .object({
    status: z.enum(['ok', 'error']),
    info: indicator,
    error: indicator,
    details: indicator,
  })
  .meta({
    id: 'Health',
    example: {
      status: 'ok',
      info: { database: { status: 'up' } },
      error: {},
      details: { database: { status: 'up' } },
    },
  });
