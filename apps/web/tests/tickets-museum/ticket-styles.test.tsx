import {
  COMMEMORATIVE_WATERMARK,
  type CommemorativeTicket,
  type JourneyTicketCandidate,
} from '@senkiro/contracts';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  inspectRenderedSvgSafety,
  type MuseumFaceContext,
  type TicketExportRecord,
  TicketMuseum,
} from '../../src/features/tickets-museum/index.ts';
import { createFixtureTicketAccess, FIXTURE_QUERY, fixtureStationLabel } from './fixture-access.ts';

const RIDE = 'sk:ride:kansai:fixture-hanshin-long';

function contextWith(
  operators: readonly { id: string; label: string }[],
  issuer: { label: string; ref: string } | null,
) {
  return (_candidate: JourneyTicketCandidate): MuseumFaceContext => ({
    ...(issuer === null ? {} : { issuerLabel: issuer.label, issuerSourceRef: issuer.ref }),
    operators,
  });
}

async function openCollect(resolveFaceContext: (c: JourneyTicketCandidate) => MuseumFaceContext) {
  const access = createFixtureTicketAccess({ empty: true });
  const view = render(
    <TicketMuseum
      access={access}
      journeyQuery={FIXTURE_QUERY}
      lang="zh-CN"
      theme="light"
      initialView="collect"
      resolveFaceContext={resolveFaceContext}
      stationLabel={(id) => fixtureStationLabel(id, 'zh-CN')}
    />,
  );
  const rideSelect = (await screen.findByRole('combobox')) as HTMLSelectElement;
  fireEvent.change(rideSelect, { target: { value: RIDE } });
  fireEvent.click(view.container.querySelector('[data-collect-base="private-fare"]') as Element);
  const part = await waitFor(() => {
    const el = view.container.querySelector('[data-collect-part="private-fare"]');
    expect(el).not.toBeNull();
    return el as HTMLElement;
  });
  return { ...view, access, part };
}

describe('P3.5-W4-S6 · operator face styles in the Ticket Museum', () => {
  it('matches a single-operator ride to that operator style and explains why', async () => {
    const { part } = await openCollect(
      contextWith([{ id: 'sk:operator:jp:hankyu', label: '阪急電鉄' }], {
        label: '阪急電鉄',
        ref: 'sk:operator:jp:hankyu',
      }),
    );
    expect(part.getAttribute('data-face-style')).toBe('hankyu');
    expect(part.getAttribute('data-style-reason')).toBe('single-operator');
    expect(part.querySelector('svg')?.getAttribute('aria-label')).toContain('阪急样式');
    expect(part.querySelector('[data-face-style="hankyu"]')).not.toBeNull();
    const notes = part.querySelector('[data-style-notes="hankyu"]') as HTMLElement;
    expect(notes.textContent).toContain('自动匹配：阪急样式');
    expect(notes.textContent).toContain('C07');
    expect(notes.textContent).toContain('A 型 3.0 × 5.75 cm');
    expect(part.querySelector('svg')?.textContent).toContain(COMMEMORATIVE_WATERMARK);
  });

  it('uses the connection-ticket style for JR + one private railway and prints the first operator as issuer', async () => {
    const { part } = await openCollect(
      contextWith(
        [
          { id: 'sk:operator:jp:hanshin', label: '阪神電車' },
          { id: 'sk:operator:jp:jr-west', label: 'JR西日本' },
        ],
        null,
      ),
    );
    expect(part.getAttribute('data-face-style')).toBe('renraku-jr-private');
    expect(part.getAttribute('data-style-reason')).toBe('jr-private-connection');
    const svgText = part.querySelector('svg')?.textContent ?? '';
    expect(svgText).toContain('連 絡 乗 車 券');
    expect(svgText).toContain('JR線');
    expect(part.querySelector('[data-face-field="issuer"]')?.textContent).toContain('阪神電車');
  });

  it('notes missing colour evidence for layout-only styles and the original layout for unreferenced operators', async () => {
    const hanshin = await openCollect(
      contextWith([{ id: 'sk:operator:jp:hanshin', label: '阪神電車' }], {
        label: '阪神電車',
        ref: 'sk:operator:jp:hanshin',
      }),
    );
    expect(hanshin.part.getAttribute('data-face-style')).toBe('hanshin');
    expect(hanshin.part.textContent).toContain('纸色为中性选择');
    hanshin.unmount();

    const keio = await openCollect(
      contextWith([{ id: 'sk:operator:jp:keio', label: '京王電鉄' }], {
        label: '京王電鉄',
        ref: 'sk:operator:jp:keio',
      }),
    );
    expect(keio.part.getAttribute('data-face-style')).toBe('generic-original');
    expect(keio.part.getAttribute('data-style-reason')).toBe('no-reference-face');
    expect(keio.part.textContent).toContain('版式为 SENKIRO 原创');
  });

  it('lets the traveller pick a style by hand, saves it on the ticket and shows it in the album', async () => {
    const { container, access } = await openCollect(
      contextWith([{ id: 'sk:operator:jp:hankyu', label: '阪急電鉄' }], {
        label: '阪急電鉄',
        ref: 'sk:operator:jp:hankyu',
      }),
    );
    fireEvent.change(container.querySelector('[data-collect-style]') as Element, {
      target: { value: 'toei' },
    });
    await waitFor(() => {
      expect(
        container
          .querySelector('[data-collect-part="private-fare"]')
          ?.getAttribute('data-face-style'),
      ).toBe('toei');
    });
    fireEvent.click(screen.getByRole('button', { name: '保存至收藏册' }));
    await screen.findByTestId('detail-specimen');

    const saved = await access.listTickets();
    expect(saved.ok).toBe(true);
    const ticket = saved.ok ? saved.value[0] : undefined;
    expect(ticket?.face?.styleId).toBe('toei');
    expect(container.querySelector('[data-detail-style="toei"]')).not.toBeNull();

    fireEvent.click(screen.getAllByRole('button', { name: '收藏册' })[0] as HTMLElement);
    const card = await waitFor(() => {
      const el = container.querySelector('[data-ticket-card]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(card.getAttribute('data-face-style')).toBe('toei');
    expect(card.textContent).toContain('都营样式');
  });

  it('keeps an old face without styleId on its original look; switching in detail only previews and exports', async () => {
    const missing = { value: null, status: 'missing', sourceRef: null } as const;
    const access = createFixtureTicketAccess({ empty: true });
    const candidate = await access.readTicketCandidate(RIDE);
    if (!candidate.ok) {
      throw new Error('fixture ride missing');
    }
    const oldTicket: CommemorativeTicket = {
      id: 'sk:ticket:kansai:old-f1-face',
      externalIds: {},
      names: candidate.value.ride.names,
      provenance: candidate.value.ride.provenance,
      validFrom: candidate.value.ride.travelDate,
      validTo: null,
      rideId: candidate.value.ride.id,
      templateId: 'kansai-maroon',
      displayOrigin: candidate.value.originNames,
      displayDestination: candidate.value.destinationNames,
      travelDate: candidate.value.ride.travelDate,
      seatClassLabel: null,
      fareProductKind: 'private-fare',
      face: {
        kind: 'private-fare',
        issuerLabel: {
          value: '阪神電車',
          status: 'ride-confirmed',
          sourceRef: 'sk:operator:jp:hanshin',
        },
        trainName: missing,
        departureTime: missing,
        arrivalTime: missing,
        car: missing,
        seat: missing,
        amountYen: missing,
      },
      partSet: null,
      nonValidWatermark: COMMEMORATIVE_WATERMARK,
      allowsBarcode: false,
    };
    expect((await access.saveTicket(oldTicket)).ok).toBe(true);
    const exports: TicketExportRecord[] = [];
    const { container } = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="dark"
        initialView="album"
        stationLabel={(id) => fixtureStationLabel(id, 'zh-CN')}
        onExportFile={(record) => exports.push(record)}
      />,
    );
    const card = await waitFor(() => {
      const el = container.querySelector('[data-ticket-card="sk:ticket:kansai:old-f1-face"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(card.getAttribute('data-face-style')).toBe('none');
    expect(card.querySelector('svg [data-face-style]')).toBeNull();

    fireEvent.click(within(card).getByRole('button', { name: '查看详情与导出' }));
    const panel = await waitFor(() => {
      const el = container.querySelector('[data-detail-style]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(panel.getAttribute('data-detail-style')).toBe('none');
    expect(panel.textContent).toContain('原版式（保存时未记录版式）');

    fireEvent.change(container.querySelector('[data-detail-style-select]') as Element, {
      target: { value: 'hanshin' },
    });
    await waitFor(() => {
      expect(
        container.querySelector('[data-detail-style]')?.getAttribute('data-detail-style'),
      ).toBe('hanshin');
    });
    expect(
      screen.getByTestId('detail-specimen').querySelector('[data-face-style="hanshin"]'),
    ).not.toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '下载矢量 SVG' }));
    await waitFor(() => expect(exports).toHaveLength(1));
    expect(exports[0]?.filename).toBe('ticket-private-fare-hanshin.svg');
    expect(exports[0]?.height).toBe(503);
    const svgText = (await exports[0]?.blob.text()) ?? '';
    expect(svgText).toContain('data-face-style="hanshin"');
    expect(inspectRenderedSvgSafety(svgText).ok).toBe(true);

    const after = await access.listTickets();
    const stored = after.ok ? after.value.find((t) => t.id === oldTicket.id) : undefined;
    expect(stored?.face).toEqual(oldTicket.face);
  });
});
