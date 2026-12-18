import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { ActivityFeed } from '@/components/susu/activity-feed';
import { sampleActivity } from '@/lib/sample-data';

describe('ActivityFeed', () => {
  it('reveals the transaction and ledger when "Verify on-chain" is opened', async () => {
    const user = userEvent.setup();
    render(<ActivityFeed entries={sampleActivity} />);

    const [first] = screen.getAllByRole('button', { name: /Verify on-chain/ });
    expect(first).toHaveAttribute('aria-expanded', 'false');

    await user.click(first);

    expect(first).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('GDT...4JQ')).toBeInTheDocument();
    expect(screen.getByText('1,204,882')).toBeInTheDocument();
  });

  it('shows one disclosure at a time', async () => {
    const user = userEvent.setup();
    render(<ActivityFeed entries={sampleActivity} />);
    const [first, second] = screen.getAllByRole('button', { name: /Verify on-chain/ });

    await user.click(first);
    await user.click(second);

    expect(first).toHaveAttribute('aria-expanded', 'false');
    expect(second).toHaveAttribute('aria-expanded', 'true');
  });

  it('says so when there is no activity', () => {
    render(<ActivityFeed entries={[]} />);

    expect(screen.getByText('No activity yet.')).toBeInTheDocument();
  });
});
