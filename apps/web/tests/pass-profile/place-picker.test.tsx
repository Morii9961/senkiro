import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { PlacePicker } from '../../src/features/route/PlacePicker.tsx';
import { ROUTE_COPY } from '../../src/features/route/route-messages.ts';
import { DEMO_AREAS } from '../fixtures/route-scenario.ts';

beforeEach(() => {
  vi.useFakeTimers();
  render(
    <PlacePicker
      end="from"
      label="出发"
      placeholder=""
      value={undefined}
      onChange={() => undefined}
      places={{ index: null, areas: DEMO_AREAS, loading: false }}
      lang="zh-CN"
      copy={ROUTE_COPY['zh-CN']}
    />,
  );
});
afterEach(() => {
  vi.useRealTimers();
});

const input = () => screen.getByRole('combobox');
const type = (value: string) => fireEvent.change(input(), { target: { value } });
const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

it('keeps the suggestions open for someone who left the field and came straight back', () => {
  fireEvent.focus(input());
  fireEvent.blur(input());
  wait(50);
  fireEvent.focus(input());
  type('梅田');
  expect(screen.getByRole('option', { name: /梅田/ })).toBeInTheDocument();
  wait(1_000);
  expect(screen.getByRole('option', { name: /梅田/ })).toBeInTheDocument();
});

it('closes the suggestions once the field has lost the focus for good', () => {
  fireEvent.focus(input());
  type('梅田');
  fireEvent.blur(input());
  wait(1_000);
  expect(screen.queryByRole('option')).toBeNull();
});
