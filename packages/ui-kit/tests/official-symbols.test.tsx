/**
 * P3.5-W4-S2 stage 2: the line symbol and station number badge use the operator's official
 * file when the app has one, and fall back to the SENKIRO strip / ring otherwise. Neither
 * component ever draws a "?" placeholder or an "unverified" label.
 */
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { LineSymbol, StationNumberBadge } from '../src/index.ts';

const OFFICIAL = { src: '/official-symbols/kintetsu/icon_line_b.svg' };

describe('<LineSymbol />', () => {
  it('shows the official mark with the station number when the app has the file', () => {
    render(
      <LineSymbol
        lineName="京都線"
        color="#e7a61a"
        prefix="B"
        number="01"
        symbol={OFFICIAL}
        lang="ja"
      />,
    );
    const symbol = screen.getByRole('img', { name: '京都線、駅ナンバー B01' });
    expect(symbol).toHaveAttribute('data-symbol-source', 'official');
    const mark = symbol.querySelector('img');
    expect(mark).toHaveAttribute('src', OFFICIAL.src);
    // The mark is decorative inside the labelled image.
    expect(mark).toHaveAttribute('alt', '');
    expect(symbol).toHaveTextContent('01');
    expect(symbol).toHaveTextContent('京都線');
    // The official file is never recoloured and the fallback strip is not drawn.
    expect(symbol.querySelector('[class*="strip"]')).toBeNull();
  });

  it('falls back to the strip and code ring without an official file', () => {
    render(
      <LineSymbol
        lineName="Test Line"
        color="#3366cc"
        prefix="TL"
        number="07"
        symbol={null}
        lang="en"
      />,
    );
    const symbol = screen.getByRole('img', { name: 'Test Line, station number TL07' });
    expect(symbol).toHaveAttribute('data-symbol-source', 'fallback');
    expect(symbol.querySelector('img')).toBeNull();
    expect(symbol.style.getPropertyValue('--sk-line-color')).toBe('#3366cc');
    expect(symbol).toHaveTextContent('TL07');
  });

  it('shows only the strip and name when no code is on record: no "?" and no "unverified"', () => {
    render(
      <LineSymbol lineName="测试线" color="#3366cc" prefix={null} symbol={null} lang="zh-CN" />,
    );
    const symbol = screen.getByRole('img', { name: '测试线' });
    expect(symbol).not.toHaveTextContent('?');
    expect(symbol.getAttribute('aria-label')).not.toMatch(/未核实|unverified|未確認/);
    expect(symbol.querySelector('[data-unverified]')).toBeNull();
    expect(symbol).toHaveTextContent('测试线');
  });

  it('only lets plain hex colours reach CSS', () => {
    render(
      <LineSymbol lineName="X" color="url(javascript:1)" prefix="X" symbol={null} lang="en" />,
    );
    expect(screen.getByRole('img').getAttribute('style')).toBeNull();
  });
});

describe('<StationNumberBadge />', () => {
  it('overlays the number on the official line mark', () => {
    render(
      <StationNumberBadge
        code="B01"
        number="01"
        color="#e7a61a"
        symbol={OFFICIAL}
        label="站号 B01"
      />,
    );
    const badge = screen.getByRole('img', { name: '站号 B01' });
    expect(badge).toHaveAttribute('data-symbol-source', 'official');
    expect(badge).toHaveAttribute('data-station-number', 'B01');
    expect(badge.querySelector('img')).toHaveAttribute('src', OFFICIAL.src);
    expect(badge).toHaveTextContent(/^01$/);
  });

  it('falls back to the verified code in the line-colour ring', () => {
    render(
      <StationNumberBadge
        code="HK-86"
        number="86"
        color="#8c1d40"
        symbol={null}
        label="站号 HK-86"
      />,
    );
    const badge = screen.getByRole('img', { name: '站号 HK-86' });
    expect(badge).toHaveAttribute('data-symbol-source', 'fallback');
    expect(badge.querySelector('img')).toBeNull();
    expect(badge).toHaveTextContent('HK-86');
    expect(badge.style.getPropertyValue('--sk-line-color')).toBe('#8c1d40');
  });

  it('falls back to the full code when the number cannot be split from the prefix', () => {
    render(
      <StationNumberBadge code="JR-A47" number={null} color="#000" symbol={OFFICIAL} label="A47" />,
    );
    const badge = screen.getByRole('img', { name: 'A47' });
    expect(badge).toHaveAttribute('data-symbol-source', 'fallback');
    expect(badge).toHaveTextContent('JR-A47');
  });
});
