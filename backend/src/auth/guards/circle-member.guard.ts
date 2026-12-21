import {
  type CanActivate,
  type ExecutionContext,
  ForbiddenException,
  Injectable,
} from '@nestjs/common';
import { MemberRepository } from '../../repositories/member.repository.js';
import { circleAndUser } from './circle-param.js';

/** Lets the request through only if the signed-in wallet is a member of the `:address` circle. */
@Injectable()
export class CircleMemberGuard implements CanActivate {
  constructor(private readonly members: MemberRepository) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const { circleAddress, user } = circleAndUser(context);
    // At most 12 members per circle, so listing them is cheap.
    const members = await this.members.listByCircle(circleAddress);
    if (!members.some((member) => member.walletAddress === user.walletAddress)) {
      throw new ForbiddenException('Only members of this circle can do this');
    }
    return true;
  }
}
