import { COMMEMORATIVE_WATERMARK } from '@senkiro/contracts';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import {
  inspectRenderedSvgSafety,
  type TicketExportRecord,
  TicketMuseum,
} from '../../src/features/tickets-museum/index.ts';
import { createFixtureTicketAccess, FIXTURE_QUERY } from './fixture-access.ts';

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
});
