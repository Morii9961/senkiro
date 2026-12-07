import { COMMEMORATIVE_WATERMARK, type CommemorativeTicket } from '@senkiro/contracts';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  inspectRenderedSvgSafety,
  MUSEUM_MESSAGES,
  type TicketExportRecord,
  TicketMuseum,
} from '../../src/features/tickets-museum/index.ts';
import {
  createFixtureTicketAccess,
  FIXTURE_QUERY,
  fixtureStationLabel,
  resolveFixtureCityZoneEvidence,
  resolveFixtureFaceContext,
} from './fixture-access.ts';

describe('TicketMuseum component & W0 callback integration', () => {
  it('renders honest empty state and allows cancelling without saving', async () => {
    const access = createFixtureTicketAccess({ empty: true });
    render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        fixtureNotice="TEST FIXTURE DATA"
      />,
    );

    expect(await screen.findByText('尚无已收藏的纪念车票')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '挑选实乘记录制作第一张纪念票' }));
    expect(await screen.findByText('从合格实乘记录制作纪念票')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '取消' }));
    expect(await screen.findByText('尚无已收藏的纪念车票')).toBeInTheDocument();
    const listAfterCancel = await access.listTickets();
    expect(listAfterCancel.ok && listAfterCancel.value).toHaveLength(0);
  });

  it('collects a new ticket, switches all 3 templates, saves, reopens detail, and exports SVG', async () => {
    const access = createFixtureTicketAccess({ empty: true });
    const exports: TicketExportRecord[] = [];

    render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="ja"
        theme="light"
        fixtureNotice="TEST FIXTURE DATA"
        onExportFile={(record) => exports.push(record)}
      />,
    );

    await screen.findByText('収蔵された記念きっぷはまだありません');
    fireEvent.click(screen.getByRole('button', { name: '新しく収蔵する' }));

    await screen.findByTestId('collect-preview-specimen');
    fireEvent.click(screen.getByRole('button', { name: '昭和 B 型硬券（入鋏痕）' }));
    fireEvent.click(screen.getByRole('button', { name: '関西私鉄マルーン典蔵カード' }));
    fireEvent.click(screen.getByRole('button', { name: '収蔵帳に保存' }));

    await screen.findByTestId('detail-specimen');
    const listAfterSave = await access.listTickets();
    expect(listAfterSave.ok && listAfterSave.value).toHaveLength(1);

    fireEvent.click(screen.getByRole('button', { name: 'ベクター SVG を保存' }));
    await waitFor(() => expect(exports).toHaveLength(1));
    const svgText = await exports[0]?.blob.text();
    expect(svgText).toContain(COMMEMORATIVE_WATERMARK);
    const safety = inspectRenderedSvgSafety(svgText ?? '');
    expect(safety.ok).toBe(true);
    expect(safety.forbiddenMatches).toEqual([]);
  });

  it('preserves detached snapshots (rideId: null) while refusing poster generation for them', async () => {
    const access = createFixtureTicketAccess();
    render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="en"
        theme="dark"
        initialView="detail"
        initialTicketId="sk:ticket:kansai:fixture-maroon-detached"
      />,
    );

    await screen.findByTestId('detail-specimen');
    expect(
      screen.getByText(/Detached snapshots have no linked ride for journey illumination/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Open HD Journey Poster' })).toBeNull();
  });

  it('defaults to exact station names when unverified, and applies Article 86 city zone only with verified central-station evidence', async () => {
    const access = createFixtureTicketAccess({ empty: true });
    render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="collect"
      />,
    );

    expect(
      await screen.findByText(/缺少中心站营业公里（>200 km）或区外折返核验证据/),
    ).toBeInTheDocument();

    const verifiedAccess = createFixtureTicketAccess({ empty: true });
    render(
      <TicketMuseum
        access={verifiedAccess}
        journeyQuery={FIXTURE_QUERY}
        lang="ja"
        theme="light"
        initialView="collect"
        resolveCityZoneEvidence={() => ({
          destinationEvidence: {
            isVerifiedJrOrdinaryJourney: true,
            centralStationOperatingKm: 556.4,
            actualRiddenKm: 552.6,
            exitsAndReentersZone: false,
            evidenceSourceRef: 'JR旅客営業規則 第86条第1項第5号（東京—大阪 556.4 km）',
          },
        })}
      />,
    );

    expect(
      await screen.findByText(/確認済み規則を適用：JR旅客営業規則 第86条第1項第5号/),
    ).toBeInTheDocument();
  });

  it('opens HD journey poster for linked ride with real illumination and unknown-km disclosure', async () => {
    const access = createFixtureTicketAccess();
    const exports: TicketExportRecord[] = [];
    render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="detail"
        initialTicketId="sk:ticket:kansai:fixture-seiji-1"
        onExportFile={(record) => exports.push(record)}
      />,
    );

    await screen.findByTestId('detail-specimen');
    fireEvent.click(screen.getByRole('button', { name: '生成一键高清旅程海报' }));
    const posterFigure = await screen.findByTestId('poster-specimen');
    expect(posterFigure.innerHTML).toContain('未披露营业里程的 44 个区段不计入公里分母');
    expect(posterFigure.innerHTML).toContain(COMMEMORATIVE_WATERMARK);

    fireEvent.click(screen.getByRole('button', { name: '下载海报 SVG' }));
    await waitFor(() => expect(exports).toHaveLength(1));
    expect(exports[0]?.width).toBe(1080);
    expect(exports[0]?.height).toBe(1380);
  });

  it('shows two parts with field tables when JR + reserved add-on are chosen, keeping not-fare-ticket fallback and blank rows', async () => {
    const access = createFixtureTicketAccess({ empty: true });

    const { container } = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="collect"
        resolveCityZoneEvidence={resolveFixtureCityZoneEvidence}
        resolveFaceContext={resolveFixtureFaceContext}
        stationLabel={(id) => fixtureStationLabel(id, 'zh-CN')}
      />,
    );

    const select = (await screen.findByRole('combobox')) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'sk:ride:kansai:fixture-shinosaka-tokyo' } });

    const jrBaseBtn = container.querySelector('[data-collect-base="jr-fare"]');
    expect(jrBaseBtn).not.toBeNull();
    fireEvent.click(jrBaseBtn as Element);

    const reservedAddonBtn = container.querySelector('[data-collect-addon="jr-ltd-exp-reserved"]');
    expect(reservedAddonBtn).not.toBeNull();
    fireEvent.click(reservedAddonBtn as Element);

    const farePart = await waitFor(() => {
      const el = container.querySelector('[data-collect-part="jr-fare"]');
      expect(el).not.toBeNull();
      expect(el?.querySelector('svg')?.textContent).toContain('大阪市内');
      return el as HTMLElement;
    });
    const reservedPart = container.querySelector(
      '[data-collect-part="jr-ltd-exp-reserved"]',
    ) as HTMLElement;
    expect(reservedPart).not.toBeNull();

    expect(
      within(farePart).getByText(/印区域名（普通乘车券，中心站营业公里 > 200 km，有来源）/),
    ).toBeInTheDocument();

    await waitFor(() => {
      expect(reservedPart.querySelector('svg')?.textContent).toContain('新大阪');
    });
    expect(
      within(reservedPart).getByText(/起点 · 印实站名（特急券或私铁券不印区域名）/),
    ).toBeInTheDocument();

    const reservedTable = reservedPart.querySelector('[data-face-fields]') as HTMLElement;
    expect(reservedTable).not.toBeNull();
    for (const key of ['departureTime', 'arrivalTime', 'car', 'seat', 'amount']) {
      const row = reservedTable.querySelector(`[data-face-field="${key}"]`) as HTMLElement;
      expect(row).not.toBeNull();
      expect(row.getAttribute('data-status')).toBe('missing');
      expect(within(row).getByText('留空')).toBeInTheDocument();
    }
  });

  it('saves multi-part tickets directly on CommemorativeTicket without faceStore, switches parts on reopen, keeps real station IDs, and exports sealed SVG', async () => {
    const access = createFixtureTicketAccess({ empty: true });
    const exports: TicketExportRecord[] = [];

    const { container, unmount } = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="collect"
        resolveCityZoneEvidence={resolveFixtureCityZoneEvidence}
        resolveFaceContext={resolveFixtureFaceContext}
        stationLabel={(id) => fixtureStationLabel(id, 'zh-CN')}
      />,
    );

    const select = (await screen.findByRole('combobox')) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'sk:ride:kansai:fixture-shinosaka-tokyo' } });
    fireEvent.click(container.querySelector('[data-collect-base="jr-fare"]') as Element);
    fireEvent.click(
      container.querySelector('[data-collect-addon="jr-ltd-exp-reserved"]') as Element,
    );

    await waitFor(() => {
      const farePart = container.querySelector('[data-collect-part="jr-fare"]');
      expect(farePart?.textContent).toContain('印区域名');
    });

    fireEvent.change(container.querySelector('[data-reserved-input="car"]') as Element, {
      target: { value: '8' },
    });
    fireEvent.change(container.querySelector('[data-reserved-input="seat"]') as Element, {
      target: { value: '5A' },
    });

    fireEvent.click(screen.getByRole('button', { name: '保存至收藏册' }));
    await screen.findByTestId('detail-specimen');

    const savedTickets = await access.listTickets();
    expect(savedTickets.ok && savedTickets.value).toHaveLength(2);
    if (savedTickets.ok) {
      expect(savedTickets.value.every((t) => t.face !== null && t.partSet !== null)).toBe(true);
      expect(new Set(savedTickets.value.map((t) => t.partSet?.setId)).size).toBe(1);
    }

    const firstId = savedTickets.ok ? savedTickets.value[1]?.id : undefined;
    unmount();

    const reopened = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="detail"
        {...(firstId ? { initialTicketId: firstId } : {})}
        resolveFaceContext={resolveFixtureFaceContext}
        stationLabel={(id) => fixtureStationLabel(id, 'zh-CN')}
        onExportFile={(record) => exports.push(record)}
      />,
    );

    await reopened.findByTestId('detail-specimen');
    const siblingBar = reopened.container.querySelector('[data-sibling-parts]') as HTMLElement;
    expect(siblingBar).not.toBeNull();
    const partButtons = within(siblingBar).getAllByRole('button');
    expect(partButtons).toHaveLength(2);

    fireEvent.click(partButtons[1] as HTMLElement);
    expect(
      reopened.container.querySelector('[data-detail-face="jr-ltd-exp-reserved"]'),
    ).not.toBeNull();
    expect(reopened.container.querySelector('[data-actual-stations]')?.textContent).toContain(
      'sk:station:kansai:jr-central-shinosaka',
    );

    fireEvent.click(reopened.getByRole('button', { name: '下载矢量 SVG' }));
    await waitFor(() => expect(exports).toHaveLength(1));
    const svgText = await exports[0]?.blob.text();
    expect(svgText).toContain(COMMEMORATIVE_WATERMARK);
    expect(inspectRenderedSvgSafety(svgText ?? '').ok).toBe(true);
  });

  it('persists typed faces on CommemorativeTicket without faceStore and removes SENKIRO Tickets title in all locales', async () => {
    for (const locale of ['zh-CN', 'ja', 'en'] as const) {
      expect(MUSEUM_MESSAGES[locale].moduleTitle).not.toContain('SENKIRO Tickets');
    }

    const access = createFixtureTicketAccess({ empty: true });
    const { container } = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="collect"
        initialCollectBase="jr-fare"
        initialCollectAddOn="jr-ltd-exp-unreserved"
      />,
    );

    await waitFor(() => {
      expect(container.querySelector('[data-collect-part="jr-fare"]')).not.toBeNull();
    });
    expect(container.querySelector('[data-face-store-missing]')).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: '保存至收藏册' }));
    await screen.findByTestId('detail-specimen');
    expect(container.querySelector('[data-detail-face="jr-fare"]')).not.toBeNull();
    expect(container.querySelector('[data-legacy-face]')).toBeNull();
  });

  it('renders a legacy v1 ticket with templateId fallback and 未记录票种 note, and renders missing-part set independently', async () => {
    const access = createFixtureTicketAccess();
    const { container, unmount } = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="detail"
        initialTicketId="sk:ticket:kansai:fixture-seiji-1"
      />,
    );

    await screen.findByTestId('detail-specimen');
    expect(container.querySelector('[data-legacy-face]')?.textContent).toContain('未记录票种');
    unmount();

    // Missing sibling part: save only part 2 of 2 directly, ensure no sibling switcher or fabricated part 1.
    const partialAccess = createFixtureTicketAccess({ empty: true });
    const partialList = await createFixtureTicketAccess().listTickets();
    const reservedTicket = partialList.ok
      ? partialList.value.find((t) => t.id === 'sk:ticket:kansai:fixture-tennoji-kix-reserved')
      : undefined;
    expect(reservedTicket).toBeDefined();
    if (reservedTicket) {
      await partialAccess.saveTicket(reservedTicket);
    }
    const partialRender = render(
      <TicketMuseum
        access={partialAccess}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="detail"
        initialTicketId="sk:ticket:kansai:fixture-tennoji-kix-reserved"
      />,
    );
    await partialRender.findByTestId('detail-specimen');
    expect(partialRender.container.querySelector('[data-sibling-parts]')).toBeNull();
    expect(
      partialRender.container.querySelector('[data-detail-face="jr-ltd-exp-reserved"]'),
    ).not.toBeNull();
  });

  it('shows insufficient-evidence fallback for Kyoto -> Tennoji without ¥1,200 and notes private add-on omission', async () => {
    const access = createFixtureTicketAccess({ empty: true });
    const { container } = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="collect"
        resolveCityZoneEvidence={resolveFixtureCityZoneEvidence}
        resolveFaceContext={resolveFixtureFaceContext}
        stationLabel={(id) => fixtureStationLabel(id, 'zh-CN')}
      />,
    );

    const select = (await screen.findByRole('combobox')) as HTMLSelectElement;
    fireEvent.change(select, { target: { value: 'sk:ride:kansai:fixture-kyoto-tennoji' } });
    fireEvent.click(container.querySelector('[data-collect-base="jr-fare"]') as Element);

    const part = await waitFor(() => {
      const el = container.querySelector('[data-collect-part="jr-fare"]');
      expect(el).not.toBeNull();
      return el as HTMLElement;
    });
    expect(
      within(part).getByText(/起点 · 印实站名（营业公里、出入区或来源不足）/),
    ).toBeInTheDocument();
    expect(
      within(part).getByText(/终点 · 印实站名（营业公里、出入区或来源不足）/),
    ).toBeInTheDocument();

    const amountRow = part.querySelector('[data-face-field="amount"]') as HTMLElement;
    expect(amountRow.getAttribute('data-status')).toBe('missing');
    expect(within(amountRow).getByText('留空')).toBeInTheDocument();
    expect(part.innerHTML).not.toContain('1,200');

    fireEvent.click(container.querySelector('[data-collect-base="private-fare"]') as Element);
    expect(await screen.findByText(/私铁附加券.*本版不生成票面/)).toBeInTheDocument();
  });

  it('degrades safely to templateId look when persisted ticket carries a corrupted face payload', async () => {
    const access = createFixtureTicketAccess({ empty: true });
    const listRes = await createFixtureTicketAccess().listTickets();
    const valid = listRes.ok
      ? listRes.value.find((t) => t.id === 'sk:ticket:kansai:fixture-jr-fare-zone')
      : undefined;
    expect(valid).toBeDefined();
    if (valid) {
      const corrupted = {
        ...valid,
        face: { kind: 'jr-fare', qrPayload: 'forbidden' },
      } as unknown as CommemorativeTicket;
      await access.saveTicket(corrupted);
    }

    const { container } = render(
      <TicketMuseum
        access={access}
        journeyQuery={FIXTURE_QUERY}
        lang="zh-CN"
        theme="light"
        initialView="detail"
        initialTicketId="sk:ticket:kansai:fixture-jr-fare-zone"
      />,
    );

    await screen.findByTestId('detail-specimen');
    expect(container.querySelector('[data-detail-face]')).toBeNull();
  });
});
