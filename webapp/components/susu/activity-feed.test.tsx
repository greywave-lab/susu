import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ActivityFeed } from '@/components/susu/activity-feed';
import { describeEvent } from '@/lib/activity';
import { buildSampleData, SAMPLE_CIRCLES } from '@/lib/sample-data';

const entries = buildSampleData()
  .events.filter((e) => e.circleAddress === SAMPLE_CIRCLES.active)
  .map((e) => describeEvent(e, { symbol: 'XLM' }));

describe('ActivityFeed', () => {
  it('reveals the transaction, ledger and explorer link when "Verify on-chain" is opened', async () => {
    const user = userEvent.setup();
    render(<ActivityFeed entries={entries} />);

    const [first] = screen.getAllByRole('button', { name: /Verify on-chain/ });
    expect(first).toHaveAttribute('aria-expanded', 'false');

    await user.click(first);

    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText(entries[0].ledger.toLocaleString('en-US'))).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Open explorer/ })).toHaveAttribute(
      'href',
      expect.stringContaining(`/tx/${entries[0].txHash}`),
    );
  });

  it('shows one disclosure at a time', async () => {
    const user = userEvent.setup();
    render(<ActivityFeed entries={entries} />);
    const [first, second] = screen.getAllByRole('button', { name: /Verify on-chain/ });

    await user.click(first);
    await user.click(second);

    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(second).toHaveAttribute('aria-expanded', 'true');
  });

  it('links each entry to its circle when labelled', () => {
    render(<ActivityFeed entries={[{ ...entries[0], circleLabel: '50 XLM · Weekly' }]} />);

    expect(screen.getByRole('link', { name: '50 XLM · Weekly' })).toHaveAttribute(
      'href',
      `/groups/${SAMPLE_CIRCLES.active}`,
    );
  });

  it('says so when there is no activity', () => {
    render(<ActivityFeed entries={[]} />);

    expect(screen.getByText('No activity yet.')).toBeInTheDocument();
  });
});
