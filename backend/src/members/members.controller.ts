import { Controller, Get, Param } from '@nestjs/common';
import { accountAddressSchema } from '../common/validation/stellar.schemas.js';
import { MembersService } from './members.service.js';

/** A wallet's circles and profile, addressed by its Stellar account address. */
@Controller('members')
export class MembersController {
  constructor(private readonly members: MembersService) {}

  @Get(':address')
  get(@Param('address', { schema: accountAddressSchema }) address: string) {
    return this.members.getWallet(address);
  }
}
