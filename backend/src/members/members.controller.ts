import { Controller, Get, Param } from '@nestjs/common';
import { ApiBadRequestResponse, ApiOkResponse, ApiOperation, ApiTags } from '@nestjs/swagger';
import { accountAddressSchema } from '../common/validation/stellar.schemas.js';
import { errorSchema, walletOverviewSchema } from '../docs/api-schemas.js';
import { MembersService } from './members.service.js';

/** A wallet's circles and profile, addressed by its Stellar account address. */
@ApiTags('Members')
@Controller('members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get(':address')
  @ApiOperation({ summary: "A wallet's profile, its circles and the circles it created" })
  @ApiOkResponse({ standardSchema: walletOverviewSchema })
  @ApiBadRequestResponse({ description: 'Not an account address', standardSchema: errorSchema })
  get(@Param('address', { schema: accountAddressSchema }) address: string) {
    return this.members.getWallet(address);
  }
}
