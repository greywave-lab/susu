import type { ActivityEntry, CircleSummary, MemberProfile } from '@/lib/domain/types';

/**
 * Sample data used by the mock services until the backend is live, and by
 * placeholder visuals such as avatar stacks.
 */

export const sampleMembers: MemberProfile[] = [
  { name: 'You', initials: 'AM', color: 'avatar-indigo' },
  { name: 'Kofi', initials: 'KO', color: 'avatar-gold' },
  { name: 'Amara', initials: 'AJ', color: 'avatar-terra' },
  { name: 'Lena', initials: 'LN', color: 'avatar-slate' },
  { name: 'Kwame', initials: 'KB', color: 'avatar-indigo' },
  { name: 'Zuri', initials: 'ZM', color: 'avatar-gold' },
];

export const sampleCircles: CircleSummary[] = [
  {
    id: 'circle-01',
    name: 'Sunday Best Circle',
    memberCount: 6,
    potLabel: '250 XLM',
    amountLabel: '50 XLM',
    nextPayoutLabel: '2 days, 4 hrs',
    isYourTurn: true,
    color: 'indigo',
  },
  {
    id: 'circle-02',
    name: 'The Builders Fund',
    memberCount: 8,
    potLabel: '640 XLM',
    amountLabel: '80 XLM',
    nextPayoutLabel: '5 days, 12 hrs',
    isYourTurn: false,
    color: 'terra',
  },
  {
    id: 'circle-03',
    name: 'Cousins & Co.',
    memberCount: 5,
    potLabel: '175 XLM',
    amountLabel: '35 XLM',
    nextPayoutLabel: '1 day, 8 hrs',
    isYourTurn: false,
    color: 'gold',
  },
];

export const sampleActivity: ActivityEntry[] = [
  {
    id: 'act-1',
    circleId: 'circle-01',
    kind: 'contribution',
    title: 'Amara contributed',
    detail: '50 XLM received',
    timeLabel: 'Today, 10:42 AM',
    txHash: 'GDT...4JQ',
    ledger: '1,204,882',
  },
  {
    id: 'act-2',
    circleId: 'circle-01',
    kind: 'payout',
    title: 'Payout released to Kofi',
    detail: '250 XLM · Cycle 3',
    timeLabel: 'Yesterday, 4:16 PM',
    txHash: 'GDT...8LM',
    ledger: '1,204,109',
  },
  {
    id: 'act-3',
    circleId: 'circle-01',
    kind: 'contribution',
    title: 'Zuri contributed',
    detail: '50 XLM received',
    timeLabel: 'Yesterday, 11:08 AM',
    txHash: 'GDT...0PQ',
    ledger: '1,203,984',
  },
  {
    id: 'act-4',
    circleId: 'circle-01',
    kind: 'cycle_completed',
    title: 'Cycle 3 completed',
    detail: 'All 6 members contributed',
    timeLabel: 'Jun 10, 9:30 AM',
    txHash: 'GDT...1XR',
    ledger: '1,202,770',
  },
];
