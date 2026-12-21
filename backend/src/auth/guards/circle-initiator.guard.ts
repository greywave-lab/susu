import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { CircleRepository } from '../../repositories/circle.repository.js';
import { circleAndUser } from './circle-param.js';

/** Lets the request through only if the signed-in wallet created the `:address` circle. */
@Injectable()
export class CircleInitiatorGuard implements CanActivate {
  constructor(private readonly circles: CircleRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { circleAddress, user } = circleAndUser(context);
    const circle = await this.circles.findByAddress(circleAddress);
    if (!circle) {
      throw new NotFoundException(`Circle ${circleAddress} not found`);
    }
    if (circle.initiatorAddress !== user.walletAddress) {
      throw new ForbiddenException("Only the circle's creator can do this");
    }
    return true;
  }
}
