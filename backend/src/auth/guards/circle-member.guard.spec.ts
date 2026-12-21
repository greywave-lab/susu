import { BadRequestException, ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { accountAddress, aCircle, aMember } from '../../../test/support/builders.js';
import { httpContext } from '../../../test/support/execution-context.js';
import { InMemoryMemberRepository } from '../../../test/support/in-memory.repositories.js';
import { CircleMemberGuard } from './circle-member.guard.js';

describe('CircleMemberGuard', () => {
  let members: InMemoryMemberRepository;
  let guard: CircleMemberGuard;
  const circle = aCircle();
  const member = accountAddress();

  beforeEach(async () => {
    members = new InMemoryMemberRepository();
    guard = new CircleMemberGuard(members);
    await members.upsert(aMember({ circleAddress: circle.address, walletAddress: member }));
  });

  const request = (walletAddress: string | null, address: string = circle.address) => ({
    params: { address },
    ...(walletAddress ? { user: { walletAddress } } : {}),
  });

  it('lets a member through', async () => {
    await expect(guard.canActivate(httpContext(request(member)))).resolves.toBe(true);
  });

  it('forbids a signed-in wallet that is not a member', async () => {
    await expect(guard.canActivate(httpContext(request(accountAddress())))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('forbids a member of a different circle', async () => {
    const other = aCircle();
    await expect(guard.canActivate(httpContext(request(member, other.address)))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('rejects a request with no session user', async () => {
    await expect(guard.canActivate(httpContext(request(null)))).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects an address param that is not a contract address', async () => {
    await expect(guard.canActivate(httpContext(request(member, 'nope')))).rejects.toThrow(
      BadRequestException,
    );
  });
});
