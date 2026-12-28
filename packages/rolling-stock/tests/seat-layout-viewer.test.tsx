// @vitest-environment jsdom
import type { Locale } from '@senkiro/contracts';
import { act, type ComponentProps } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  getSeatLayoutBook,
  SEAT_LAYOUT_BOOKS,
  SEAT_LAYOUT_MESSAGES,
  type SeatLayoutBook,
  SeatLayoutViewer,
} from '../src/seat-layout/index.ts';
import { neighbourSeat } from '../src/seat-layout/plan.ts';

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.unstubAllGlobals();
});

function bookOf(vehicleId: string): SeatLayoutBook {
  const book = getSeatLayoutBook(vehicleId);
  if (!book) {
    throw new Error(`no seat layout for ${vehicleId}`);
  }
  return book;
}

const N700S = bookOf('sk:vehicle:jp:shinkansen-n700s');
const E235 = bookOf('sk:vehicle:jp:jr-east-e235-0');
const KEIHAN = bookOf('sk:vehicle:jp:keihan-8000');

function show(
  book: SeatLayoutBook,
  extra: Partial<ComponentProps<typeof SeatLayoutViewer>> = {},
  locale: Locale = 'zh-CN',
) {
  act(() =>
    root.render(
      <SeatLayoutViewer
        book={book}
        locale={locale}
        messages={SEAT_LAYOUT_MESSAGES[locale]}
        {...extra}
      />,
    ),
  );
}

function get(selector: string): HTMLElement {
  const node = host.querySelector<HTMLElement>(selector);
  if (!node) {
    throw new Error(`nothing matches ${selector}`);
  }
  return node;
}

function press(key: string) {
  act(() => {
    document.activeElement?.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });
}

const focusedSeat = () => document.activeElement?.getAttribute('data-seat-id');
const click = (node: Element) =>
  act(() => {
    node.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });

describe('SeatLayoutViewer', () => {
  it('reads out car, number, class, type and status of a seat', () => {
    show(N700S, { defaultCarNo: 9 });
    expect(get('[data-seat-id="3A"]').getAttribute('aria-label')).toBe(
      '9 号车，绿色车厢，3A 席，绿色席，回转式座席，朝向可变，是否优先席未详',
    );
  });

  it('describes unnumbered seats by position and never invents a number', () => {
    show(E235, { defaultCarNo: 2 });
    const label = get('[data-seat-id="end-left-top-2"]').getAttribute('aria-label') ?? '';
    expect(label).toContain('无席号（图上第 1 列，左起第 2 席）');
    expect(label).toContain('优先席');
    expect(host.querySelectorAll('[role="option"] text')).toHaveLength(0);
  });

  it('moves between seats with the arrow keys and selects with Enter', () => {
    const onSelectionChange = vi.fn();
    show(N700S, { defaultCarNo: 3, onSelectionChange });
    act(() => get('[data-seat-id="1A"]').focus());
    press('ArrowRight');
    expect(focusedSeat()).toBe('2A');
    press('ArrowUp');
    expect(focusedSeat()).toBe('2B');
    press('End');
    expect(focusedSeat()).toBe('17A');
    press('Home');
    expect(focusedSeat()).toBe('1E');
    expect(host.querySelectorAll('[role="option"][tabindex="0"]')).toHaveLength(1);

    press('Enter');
    expect(get('[data-seat-id="1E"]').getAttribute('aria-selected')).toBe('true');
    expect(get('[data-slot="seat-detail"]').textContent).toContain('1E 席');
    expect(onSelectionChange).toHaveBeenLastCalledWith({
      formationId: 'n700s-16car',
      carNo: 3,
      layoutId: 'n700s-car3',
      seatId: '1E',
      seatNo: '1E',
    });
    press(' ');
    expect(host.querySelector('[aria-selected="true"]')).toBeNull();
  });

  it('changes car with the arrow keys and drops the old seat', () => {
    show(N700S, { defaultCarNo: 10 });
    click(get('[data-seat-id="1A"]'));
    act(() => get('[data-car-no="10"]').focus());
    press('ArrowRight');
    expect(get('[data-car-no="11"]').getAttribute('aria-checked')).toBe('true');
    expect(document.activeElement?.getAttribute('data-car-no')).toBe('11');
    expect(get('h3').textContent).toBe('11 号车');
    expect(host.querySelector('[aria-selected="true"]')).toBeNull();
  });

  it('switches between versions of a car', () => {
    show(N700S, { defaultCarNo: 11 });
    expect(host.querySelectorAll('[role="option"]')).toHaveLength(63);
    const later = [...host.querySelectorAll('[role="radio"]')].find((node) =>
      node.textContent?.includes('6 处轮椅空间'),
    );
    if (!later) {
      throw new Error('no version switch');
    }
    click(later);
    expect(host.querySelectorAll('[role="option"]')).toHaveLength(56);
    expect(host.textContent).toContain('轮椅空间 11E');
  });

  it('states the condition of uses that vary by train', () => {
    show(N700S, { defaultCarNo: 4 });
    expect(get('[data-car-no="4"]').getAttribute('aria-label')).toContain('指定席（「希望」号）');
    expect(get('[data-car-no="4"]').textContent).toContain('※');
    expect(get('[data-car-no="9"]').textContent).toContain('绿');
  });

  it('spells out women-only in the car strip even when it depends on the time', () => {
    show(KEIHAN);
    expect(get('[data-car-no="1"]').textContent).toBe('1女性 ※');
    expect(get('[data-car-no="1"]').getAttribute('aria-label')).toContain('工作日早晨');
  });

  it('shows both decks of a double-decker', () => {
    show(KEIHAN, { defaultCarNo: 4 });
    expect(host.querySelectorAll('[role="option"]')).toHaveLength(78);
    expect(host.textContent).toContain('上层');
    expect(host.textContent).toContain('下层');
  });

  it('shows a missing car as missing, with the reason and no plan', () => {
    const formation = E235.formations[0];
    if (!formation) {
      throw new Error('no formation');
    }
    const reason = { zh: '没有查到布局', ja: '配置が不明', en: 'Not found', ja_kana: null };
    const cars = formation.cars.map((entry) =>
      entry.carNo === 10
        ? {
            carNo: 10,
            modelCode: null,
            designations: [],
            layoutId: null,
            alternates: [] as const,
            missing: { reason, checked: ['https://example.com/'] },
          }
        : entry,
    );
    show({ ...E235, formations: [{ ...formation, cars }] }, { defaultCarNo: 10 });
    expect(host.textContent).toContain('没有查到布局');
    expect(host.querySelector('[role="listbox"]')).toBeNull();
    expect(get('[data-car-no="10"]').getAttribute('aria-label')).toContain('这节车没有画');
  });

  it('takes all copy from outside', () => {
    show(N700S, { defaultCarNo: 1 }, 'ja');
    expect(get('[data-seat-id="1A"]').getAttribute('aria-label')).toContain('1号車');
    show(N700S, { defaultCarNo: 1 }, 'en');
    expect(get('[data-seat-id="1A"]').getAttribute('aria-label')).toContain('Seat 1A');
    const custom = { ...SEAT_LAYOUT_MESSAGES.en, legendLabel: 'My key' };
    show(N700S, { defaultCarNo: 1, messages: custom }, 'en');
    expect(host.textContent).toContain('My key');
    expect(host.textContent).not.toMatch(/[\u4e00-\u9fff]{2}号车|座席图/);
  });
});

describe('seat navigation', () => {
  it('reaches every seat of every car with the arrow keys', () => {
    const unreachable: string[] = [];
    for (const layout of SEAT_LAYOUT_BOOKS.flatMap((book) => book.layouts)) {
      const hasLower = layout.decks.some((deck) => deck.id === 'lower');
      const levels = hasLower ? [['main', 'upper'], ['lower']] : [['main']];
      for (const decks of levels) {
        const seats = layout.seats.filter((seat) => decks.includes(seat.deck));
        const reached = new Set(seats.slice(0, 1));
        for (const seat of reached) {
          for (const direction of ['left', 'right', 'up', 'down'] as const) {
            const next = neighbourSeat(seats, seat, direction);
            if (next) {
              reached.add(next);
            }
          }
        }
        for (const seat of seats.filter((item) => !reached.has(item))) {
          unreachable.push(`${layout.id} ${seat.id}`);
        }
      }
    }
    expect(unreachable).toEqual([]);
  });

  it('says so while part of a long car is out of sight', () => {
    const width = vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockReturnValue(1200);
    const room = vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(800);
    show(N700S);
    const box = get('[data-slot="seat-plan-scroller"]');
    const marks = () => [
      box.hasAttribute('data-more-start'),
      box.hasAttribute('data-more-end'),
      host.querySelector('[data-slot="seat-plan-more"]') !== null,
    ];
    const scrollTo = (left: number) =>
      act(() => {
        box.scrollLeft = left;
        box.dispatchEvent(new Event('scroll'));
      });
    expect(marks()).toEqual([false, true, true]);
    scrollTo(200);
    expect(marks()).toEqual([true, true, true]);
    scrollTo(400);
    expect(marks()).toEqual([true, false, true]);
    width.mockReturnValue(800);
    scrollTo(0);
    expect(marks()).toEqual([false, false, false]);
    width.mockRestore();
    room.mockRestore();
  });
});
