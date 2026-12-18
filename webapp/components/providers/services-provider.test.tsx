import { renderHook } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { useServices } from '@/components/providers/services-provider';

describe('useServices', () => {
  it('fails clearly when used outside the provider', () => {
    expect(() => renderHook(() => useServices())).toThrow(
      'useServices must be used inside <ServicesProvider>',
    );
  });
});
