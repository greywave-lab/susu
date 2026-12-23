import { describe, expect, it } from 'vitest';
import { circleActions, type Viewer } from '@/lib/circles/rules';
import type { GroupDetail } from '@/lib/domain/types';
import { buildSampleData, SAMPLE_CIRCLES, SAMPLE_WALLETS } from '@/lib/sample-data';

const NOW = new Date('2027-01-10T12:00:00Z');
const DAY = 24 * 60 * 60 * 1000;
const data = buildSampleData(NOW);
const group = (address: string) => data.groups.find((g) => g.address === address)!;

const viewer = (address: string | null, extra: Partial<Viewer> = {}): Viewer => ({
  address,
  invited: false,
  paidCurrentCycle: false,
  ...extra,
});

const { you, kofi, kwame, zuri, tunde } = SAMPLE_WALLETS;
/** Esi isn't in the active or open circles. */
const STRANGER = SAMPLE_WALLETS.esi;

describe('circleActions: joining', () => {
  it('lets a connected non-member join an open forming circle', () => {
    expect(circleActions(group(SAMPLE_CIRCLES.open), viewer(you), NOW).join.allowed).toBe(true);
  });

  it('requires a wallet', () => {
    expect(circleActions(group(SAMPLE_CIRCLES.open), viewer(null), NOW).join).toEqual({
      allowed: false,
      reason: 'Connect a wallet first.',
    });
  });

  it('blocks uninvited wallets from an invite-only circle and admits invited ones', () => {
    const circle = group(SAMPLE_CIRCLES.inviteOnly);
    const blocked = circleActions(circle, viewer(kwame), NOW).join;
    expect(blocked.allowed).toBe(false);
    expect(!blocked.allowed && blocked.reason).toMatch(/invite-only/);
    expect(circleActions(circle, viewer(tunde, { invited: true }), NOW).join.allowed).toBe(true);
  });

  it('blocks members, full circles and started circles', () => {
    expect(circleActions(group(SAMPLE_CIRCLES.open), viewer(zuri), NOW).join.allowed).toBe(false);
    const full: GroupDetail = { ...group(SAMPLE_CIRCLES.open), memberCount: 5 };
    expect(circleActions(full, viewer(you), NOW).join.allowed).toBe(false);
    expect(circleActions(group(SAMPLE_CIRCLES.active), viewer(STRANGER), NOW).join.allowed).toBe(
      false,
    );
  });
});

describe('circleActions: leaving and starting', () => {
  it('lets members leave only while forming', () => {
    expect(circleActions(group(SAMPLE_CIRCLES.open), viewer(zuri), NOW).leave.allowed).toBe(true);
    expect(circleActions(group(SAMPLE_CIRCLES.active), viewer(you), NOW).leave.allowed).toBe(false);
  });

  it('lets the initiator start once there are two members', () => {
    expect(circleActions(group(SAMPLE_CIRCLES.open), viewer(kwame), NOW).start.allowed).toBe(true);
    const alone: GroupDetail = { ...group(SAMPLE_CIRCLES.open), memberCount: 1 };
    expect(circleActions(alone, viewer(kwame), NOW).start.allowed).toBe(false);
  });

  it('lets anyone start once the first due date has passed', () => {
    const circle = group(SAMPLE_CIRCLES.open);
    expect(circleActions(circle, viewer(STRANGER), NOW).start.allowed).toBe(false);
    const later = new Date(new Date(circle.firstDue!).getTime() + DAY);
    expect(circleActions(circle, viewer(STRANGER), later).start.allowed).toBe(true);
  });
});

describe('circleActions: the rotation', () => {
  const circle = group(SAMPLE_CIRCLES.active);

  it('lets a member who has not paid contribute', () => {
    expect(circleActions(circle, viewer(you), NOW).contribute.allowed).toBe(true);
    expect(
      circleActions(circle, viewer(kofi, { paidCurrentCycle: true }), NOW).contribute.allowed,
    ).toBe(false);
    expect(circleActions(circle, viewer(STRANGER), NOW).contribute.allowed).toBe(false);
  });

  it('settles only when everyone paid or the deadline passed', () => {
    expect(circleActions(circle, viewer(you), NOW).advance.allowed).toBe(false);
    const cycle = circle.cycles.find((c) => c.number === circle.currentCycle)!;
    const afterDeadline = new Date(new Date(cycle.deadline).getTime() + 1000);
    expect(circleActions(circle, viewer(STRANGER), afterDeadline).advance.allowed).toBe(true);
    const allPaid: GroupDetail = {
      ...circle,
      cycles: circle.cycles.map((c) => (c === cycle ? { ...c, contributions: 4 } : c)),
    };
    expect(circleActions(allPaid, viewer(STRANGER), NOW).advance.allowed).toBe(true);
  });
});

describe('circleActions: invites', () => {
  it('are for the initiator of a forming invite-only circle only', () => {
    expect(circleActions(group(SAMPLE_CIRCLES.inviteOnly), viewer(you), NOW).invite.allowed).toBe(
      true,
    );
    expect(circleActions(group(SAMPLE_CIRCLES.inviteOnly), viewer(kwame), NOW).invite.allowed).toBe(
      false,
    );
    expect(circleActions(group(SAMPLE_CIRCLES.open), viewer(kwame), NOW).invite.allowed).toBe(
      false,
    );
  });
});
