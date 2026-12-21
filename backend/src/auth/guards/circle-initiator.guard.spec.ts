import { ForbiddenException, NotFoundException, UnauthorizedException } from '@nestjs/common';
import { accountAddress, aCircle } from '../../../test/support/builders.js';
import { httpContext } from '../../../test/support/execution-context.js';
import { InMemoryCircleRepository } from '../../../test/support/in-memory.repositories.js';
import { CircleInitiatorGuard } from './circle-initiator.guard.js';

describe('CircleInitiatorGuard', () => {
  let circles: InMemoryCircleRepository;
  let guard: CircleInitiatorGuard;
  const initiator = accountAddress();
  const circle = aCircle({ initiatorAddress: initiator });

  beforeEach(async () => {
    circles = new InMemoryCircleRepository();
    guard = new CircleInitiatorGuard(circles);
    await circles.upsert(circle);
  });

  const request = (walletAddress: string | null, address: string = circle.address) => ({
    params: { address },
    ...(walletAddress ? { user: { walletAddress } } : {}),
  });

  it("lets the circle's initiator through", async () => {
    await expect(guard.canActivate(httpContext(request(initiator)))).resolves.toBe(true);
  });

  it('forbids anyone else', async () => {
    await expect(guard.canActivate(httpContext(request(accountAddress())))).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('404s for an unknown circle', async () => {
    await expect(
      guard.canActivate(httpContext(request(initiator, aCircle().address))),
    ).rejects.toThrow(NotFoundException);
  });

  it('rejects a request with no session user', async () => {
    await expect(guard.canActivate(httpContext(request(null)))).rejects.toThrow(
      UnauthorizedException,
    );
  });
});
