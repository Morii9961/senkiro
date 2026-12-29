import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  FaceSamples,
  MUSEUM_MARK,
  PRINTED_SAMPLE_IDS,
  SAMPLE_MESSAGES,
  type TicketExportRecord,
  TicketMuseum,
} from '../../src/features/tickets-museum/index.ts';
import { createFixtureTicketAccess, FIXTURE_QUERY } from './fixture-access.ts';

const ZH = SAMPLE_MESSAGES['zh-CN'];

afterEach(() => vi.unstubAllGlobals());

async function shownTicket(id: string) {
  const figure = await screen.findByTestId(`face-sample-${id}`);
  await waitFor(() => expect(figure.querySelector('svg')).not.toBeNull());
  return figure;
}

describe('P4-S12-B · layout samples in the Ticket Museum', () => {
  it('opens from the museum bar and shows each specimen with its watermark', async () => {
    const files: TicketExportRecord[] = [];
    render(
      <TicketMuseum
        access={createFixtureTicketAccess({ empty: true })}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        onExportFile={(file) => files.push(file)}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: ZH.nav }));
    expect(screen.getByText(ZH.notice)).toBeTruthy();
    for (const id of PRINTED_SAMPLE_IDS) {
      fireEvent.click(screen.getByRole('button', { name: ZH.names[id] }));
      const figure = await shownTicket(id);
      expect(figure.querySelector(`[data-museum-mark="${MUSEUM_MARK}"] path`)).not.toBeNull();
      fireEvent.click(screen.getByRole('button', { name: ZH.exportSvg }));
      expect(await files.at(-1)?.blob.text()).toContain(`data-museum-mark="${MUSEUM_MARK}"`);
      expect(files.at(-1)?.filename).toBe(`senkiro-sample-${id}.svg`);
    }
  });

  it.each([
    ['zh-CN', '不是实际票价'],
    ['ja', '実際の運賃・料金ではありません'],
    ['en', 'not actual fares'],
  ] as const)('says beside the ticket that its price is an example (%s)', async (lang, words) => {
    render(<FaceSamples lang={lang} onFile={() => undefined} onError={() => undefined} />);
    expect(screen.getByText(SAMPLE_MESSAGES[lang].notice).textContent).toContain(words);
    await shownTicket('jr-long-distance');
  });

  it('says 未记录 for a fact the specimen does not record, and explains coded values', async () => {
    const { container } = render(
      <FaceSamples lang="zh-CN" onFile={() => undefined} onError={() => undefined} />,
    );
    await shownTicket('jr-long-distance');
    const cell = (field: string) =>
      container.querySelector(`[data-sample-field="${field}"] td`)?.textContent;
    expect(cell('markRow')).toBe('未记录');
    expect(cell('salesChannel')).toBe('未记录');
    expect(cell('discount')).toBe('学生折扣');
    expect(cell('stopover')).toContain('余程作废');
  });

  it('prints only the ticket, museum name included, and clears the sheet afterwards', async () => {
    const print = vi.fn(() => {
      const sheet = document.querySelector('[data-print-sheet]');
      expect(sheet?.parentElement).toBe(document.body);
      expect(sheet?.querySelector(`[data-museum-mark="${MUSEUM_MARK}"] path`)).not.toBeNull();
      // The hidden screen copy must not own the pattern the sheet refers to.
      const ids = [...document.querySelectorAll('svg [id]')].map((element) => element.id);
      expect(new Set(ids).size).toBe(ids.length);
      for (const [, id] of (sheet?.innerHTML ?? '').matchAll(/url\(#([^)]+)\)/g)) {
        expect(sheet?.querySelector(`[id="${id}"]`), id).not.toBeNull();
      }
    });
    vi.stubGlobal('print', print);
    render(<FaceSamples lang="ja" onFile={() => undefined} onError={() => undefined} />);
    await shownTicket('jr-long-distance');
    fireEvent.click(screen.getByRole('button', { name: SAMPLE_MESSAGES.ja.print }));
    await waitFor(() => expect(print).toHaveBeenCalledTimes(1));
    fireEvent(window, new Event('afterprint'));
    await waitFor(() => expect(document.querySelector('[data-print-sheet]')).toBeNull());
  });
});
