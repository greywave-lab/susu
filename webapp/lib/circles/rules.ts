import type { GroupDetail } from '@/lib/domain/types';

/**
 * Which contract calls a wallet can make on a circle right now, mirroring the
 * group contract's checks, so the UI only offers calls that would succeed and
 * says why the others won't.
 */

/** Fewest members a circle can start with (`susu_types::MIN_MEMBERS`). */
export const MIN_MEMBERS = 2;

/** Most members a circle can have (`susu_types::MAX_MEMBERS`). */
export const MAX_MEMBERS = 12;

/** Most addresses one `invite` call accepts (`MAX_INVITES_PER_CALL`). */
export const MAX_INVITES_PER_CALL = 20;

/** Furthest ahead a first due date may be (`MAX_FIRST_DUE_DELAY`, one year). */
export const MAX_FIRST_DUE_DELAY_MS = 365 * 24 * 60 * 60 * 1000;

export interface Viewer {
  /** The connected wallet, or null when none is connected. */
  address: string | null;
  /** Whether the wallet is on the circle's invite list. */
  invited: boolean;
  /** Whether the wallet has paid the current cycle. */
  paidCurrentCycle: boolean;
}

export type ActionName = 'join' | 'leave' | 'start' | 'contribute' | 'advance' | 'invite';

/** Whether an action is available, and if not, why (for the UI to show). */
export type ActionState = { allowed: true } | { allowed: false; reason: string };

export type CircleActions = Record<ActionName, ActionState>;

const ok: ActionState = { allowed: true };
const no = (reason: string): ActionState => ({ allowed: false, reason });

export function isMember(circle: GroupDetail, address: string | null): boolean {
  return !!address && circle.members.some((member) => member.walletAddress === address);
}

export function isInitiator(circle: GroupDetail, address: string | null): boolean {
  return !!address && circle.initiatorAddress === address;
}

/** The cycle in progress, if the circle is active. */
export function currentCycle(circle: GroupDetail) {
  if (circle.status !== 'active') return undefined;
  return circle.cycles.find((cycle) => cycle.number === circle.currentCycle);
}

/** Whether the first due date is set and has passed, which lets anyone start the circle. */
export function firstDuePassed(circle: GroupDetail, now: Date): boolean {
  return !!circle.firstDue && now.getTime() >= new Date(circle.firstDue).getTime();
}

export function circleActions(circle: GroupDetail, viewer: Viewer, now: Date): CircleActions {
  const connected = !!viewer.address;
  const member = isMember(circle, viewer.address);
  const initiator = isInitiator(circle, viewer.address);
  const forming = circle.status === 'forming';
  const active = circle.status === 'active';
  const needWallet = no('Connect a wallet first.');

  const join = (() => {
    if (!forming) return no('This circle is no longer accepting members.');
    if (member) return no("You're already a member.");
    if (circle.memberCount >= circle.maxMembers) return no('This circle is full.');
    if (!connected) return needWallet;
    if (circle.inviteOnly && !viewer.invited) {
      return no('This circle is invite-only. Ask its creator to invite your wallet address.');
    }
    return ok;
  })();

  const leave = (() => {
    if (!forming) return no('Members can only leave before the circle starts.');
    if (!member) return no('Only members can leave.');
    return ok;
  })();

  const start = (() => {
    if (!forming) return no('The circle has already started.');
    if (circle.memberCount < MIN_MEMBERS) {
      return no(`A circle needs at least ${MIN_MEMBERS} members to start.`);
    }
    if (initiator) return ok;
    if (firstDuePassed(circle, now)) return connected ? ok : needWallet;
    return no(
      circle.firstDue
        ? 'Only the creator can start it before the first due date.'
        : 'Only the creator can start it before it fills up.',
    );
  })();

  const cycle = currentCycle(circle);

  const contribute = (() => {
    if (!active || !cycle) return no('Contributions open when the circle starts.');
    if (!member) return no('Only members contribute.');
    if (viewer.paidCurrentCycle) return no("You've paid this cycle.");
    return ok;
  })();

  const advance = (() => {
    if (!active || !cycle) return no('There is no cycle to settle.');
    const everyonePaid = cycle.contributions >= circle.memberCount;
    const deadlinePassed = now.getTime() >= new Date(cycle.deadline).getTime();
    if (!everyonePaid && !deadlinePassed) {
      return no('A cycle settles once everyone has paid or its deadline passes.');
    }
    return connected ? ok : needWallet;
  })();

  const invite = (() => {
    if (!circle.inviteOnly) return no('Anyone can join this circle; it has no invite list.');
    if (!initiator) return no('Only the creator manages invites.');
    if (!forming) return no('Invites close when the circle starts.');
    return ok;
  })();

  return { join, leave, start, contribute, advance, invite };
}
