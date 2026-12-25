import { Body, Controller, Delete, HttpCode, Patch, Post } from '@nestjs/common';
import {
  ApiBadGatewayResponse,
  ApiBadRequestResponse,
  ApiCookieAuth,
  ApiOkResponse,
  ApiOperation,
  ApiServiceUnavailableResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { z } from 'zod';
import { Authenticated, CurrentUser } from '../auth/decorators.js';
import type { SessionUser } from '../auth/session-user.js';
import { RateLimit } from '../common/rate-limit/rate-limits.js';
import { SESSION_AUTH } from '../docs/api-docs.js';
import { avatarUploadSchema, errorSchema, userSchema } from '../docs/api-schemas.js';
import {
  AVATAR_TYPES,
  type AvatarContentType,
  MAX_AVATAR_BYTES,
  ProfileService,
} from './profile.service.js';

/** Most characters in a display name. */
export const MAX_DISPLAY_NAME_LENGTH = 40;

// Strict: unknown fields are rejected, so typos surface as 400s.
const profileBody = z.strictObject({
  displayName: z
    .string()
    .trim()
    .min(1, 'must not be empty; send null to clear it')
    .max(MAX_DISPLAY_NAME_LENGTH)
    .regex(/^\P{Cc}*$/u, 'must not contain control characters')
    .nullable()
    .meta({ description: 'Shown instead of the wallet address. null clears it', example: 'Ada' }),
});

const uploadUrlBody = z.strictObject({
  contentType: z.enum(Object.keys(AVATAR_TYPES) as [AvatarContentType, ...AvatarContentType[]]),
  size: z
    .number()
    .int()
    .min(1)
    .max(MAX_AVATAR_BYTES, `must be at most ${MAX_AVATAR_BYTES} bytes (2 MiB)`)
    .meta({ description: 'Size of the image in bytes' }),
});

const avatarBody = z.strictObject({
  path: z
    .string()
    .min(1)
    .max(200)
    .meta({ description: 'The path from POST /v1/me/avatar/upload-url' }),
});

const notConfigured = {
  description: 'Avatar uploads are not configured on this server',
  standardSchema: errorSchema,
};

/** The signed-in wallet's own profile: display name and avatar. */
@ApiTags('Profile')
@ApiCookieAuth(SESSION_AUTH)
@ApiUnauthorizedResponse({ description: 'Not signed in', standardSchema: errorSchema })
@ApiTooManyRequestsResponse({ description: 'Rate limit exceeded' })
@Authenticated()
@Controller('me')
export class ProfileController {
  constructor(private readonly profiles: ProfileService) {}

  @Patch('profile')
  @RateLimit('writes')
  @ApiOperation({ summary: 'Set or clear the display name' })
  @ApiOkResponse({ standardSchema: userSchema })
  @ApiBadRequestResponse({ description: 'Invalid display name', standardSchema: errorSchema })
  updateProfile(
    @CurrentUser() user: SessionUser,
    @Body({ schema: profileBody }) body: z.infer<typeof profileBody>,
  ) {
    return this.profiles.updateDisplayName(user.walletAddress, body.displayName);
  }

  @Post('avatar/upload-url')
  @HttpCode(200)
  @RateLimit('uploads')
  @ApiOperation({
    summary: 'Avatar step 1: get a signed URL to upload the image to',
    description:
      'PUT the image to `uploadUrl` with its Content-Type, then send `path` to POST /v1/me/avatar. ' +
      'PNG, JPEG or WebP, at most 2 MiB.',
  })
  @ApiOkResponse({ standardSchema: avatarUploadSchema })
  @ApiBadRequestResponse({
    description: 'Unsupported type or too large',
    standardSchema: errorSchema,
  })
  @ApiServiceUnavailableResponse(notConfigured)
  @ApiBadGatewayResponse({ description: 'Storage failed', standardSchema: errorSchema })
  createUploadUrl(
    @CurrentUser() user: SessionUser,
    @Body({ schema: uploadUrlBody }) body: z.infer<typeof uploadUrlBody>,
  ) {
    return this.profiles.createAvatarUpload(user.walletAddress, body.contentType);
  }

  @Post('avatar')
  @HttpCode(200)
  @RateLimit('writes')
  @ApiOperation({
    summary: 'Avatar step 2: use the uploaded image as the avatar',
    description: 'Replaces (and deletes) any previous avatar.',
  })
  @ApiOkResponse({ standardSchema: userSchema })
  @ApiBadRequestResponse({
    description: "Not a path issued to this wallet's upload URL",
    standardSchema: errorSchema,
  })
  @ApiServiceUnavailableResponse(notConfigured)
  setAvatar(
    @CurrentUser() user: SessionUser,
    @Body({ schema: avatarBody }) body: z.infer<typeof avatarBody>,
  ) {
    return this.profiles.setAvatar(user.walletAddress, body.path);
  }

  @Delete('avatar')
  @RateLimit('writes')
  @ApiOperation({ summary: 'Remove the avatar' })
  @ApiOkResponse({ standardSchema: userSchema })
  @ApiServiceUnavailableResponse(notConfigured)
  clearAvatar(@CurrentUser() user: SessionUser) {
    return this.profiles.clearAvatar(user.walletAddress);
  }
}
