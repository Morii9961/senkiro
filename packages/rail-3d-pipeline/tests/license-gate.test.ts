import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  enforceLicenseGate,
  isOdblSource,
  LicenseGateError,
  loadSpatialSourcesRegistry,
  type SpatialSourcesRegistry,
} from '../src/license-gate.ts';

const REGISTRY_PATH = resolve(
  import.meta.dirname,
  '../../../docs/3d-research/spatial-sources.json',
);
const SAMPLE_SHA256 = 'a'.repeat(64);

function cloneRegistry(registry: SpatialSourcesRegistry): SpatialSourcesRegistry {
  return JSON.parse(JSON.stringify(registry)) as SpatialSourcesRegistry;
}

describe('license-gate (W0-S1 spatial-sources.json hard gate)', () => {
  it('passes verified PLATEAU (13104/13113/13114), GSI DEM (with compile hash), and SENKIRO AGPL procedural assets', async () => {
    const { registry, registrySha256 } = await loadSpatialSourcesRegistry(REGISTRY_PATH);

    const report = enforceLicenseGate(
      registry,
      [
        { sourceId: 'sk:source:plateau:13104-bldg-lod2-2025' },
        { sourceId: 'sk:source:plateau:13113-brid-lod2-2025' },
        { sourceId: 'sk:source:plateau:13114-bldg-tran-2025' },
        { sourceId: 'sk:source:jp:gsi-dem5a-png', observedHash: SAMPLE_SHA256 },
        { sourceId: 'sk:source:jp:gsi-dem10b-png', observedHash: SAMPLE_SHA256 },
        { sourceId: 'sk:source:senkiro:procedural-pbr-3d' },
      ],
      { outputTarget: 'main-package' },
      registrySha256,
    );

    expect(report.passed).toBe(true);
    expect(report.registrySha256).toBe(registrySha256);
    expect(report.catalogSnapshotSha256).toBe(registry.catalogSnapshot.sha256);
    expect(report.verifiedSources).toHaveLength(6);
    expect(report.attributions.length).toBeGreaterThanOrEqual(4);
    expect(report.verifiedSources.every((s) => !s.isOdbl)).toBe(true);
  });

  it('hard-aborts when a source is missing required authorization metadata or hash', async () => {
    const { registry } = await loadSpatialSourcesRegistry(REGISTRY_PATH);

    // 1. Missing runtime hash on a tile-sha256-at-compile source (expectedHash: null)
    expect(() =>
      enforceLicenseGate(registry, [{ sourceId: 'sk:source:jp:gsi-dem5a-png' }]),
    ).toThrowError(LicenseGateError);

    try {
      enforceLicenseGate(registry, [{ sourceId: 'sk:source:jp:gsi-dem5a-png' }]);
    } catch (err) {
      expect(err).toBeInstanceOf(LicenseGateError);
      expect((err as LicenseGateError).code).toBe('HASH_MISSING');
    }

    // 2. Hash mismatch against expectedHash
    try {
      enforceLicenseGate(registry, [
        { sourceId: 'sk:source:plateau:13104-bldg-lod2-2025', observedHash: 'f'.repeat(64) },
      ]);
      expect.unreachable('Should have thrown HASH_MISMATCH');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('HASH_MISMATCH');
    }

    // 3. Missing attributionText / licenseVersion / rightsHolder in mutated registry
    const broken = cloneRegistry(registry);
    const mutableTarget = broken.sources[0] as unknown as Record<string, unknown>;
    mutableTarget.attributionText = '';
    try {
      enforceLicenseGate(broken, [{ sourceId: 'sk:source:plateau:13104-bldg-lod1-2025' }]);
      expect.unreachable('Should have thrown MISSING_REQUIRED_FIELD');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('MISSING_REQUIRED_FIELD');
    }

    // 4. Unverified source is blocked unconditionally
    const unverified = cloneRegistry(registry);
    const firstMeta = unverified.sources[0]?.meta as unknown as Record<string, unknown>;
    firstMeta.verificationStatus = 'unverified';
    try {
      enforceLicenseGate(unverified, [{ sourceId: 'sk:source:plateau:13104-bldg-lod1-2025' }], {
        allowPartialVerification: true,
      });
      expect.unreachable('Should have thrown UNVERIFIED_SOURCE');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('UNVERIFIED_SOURCE');
    }

    // 5. Partial verification blocked by default (e.g. gsi-jpgeo2024-geoid)
    try {
      enforceLicenseGate(registry, [
        { sourceId: 'sk:source:jp:gsi-jpgeo2024-geoid', observedHash: SAMPLE_SHA256 },
      ]);
      expect.unreachable('Should have thrown UNVERIFIED_SOURCE for partial source');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('UNVERIFIED_SOURCE');
    }

    // 6. Unregistered source blocked
    try {
      enforceLicenseGate(registry, [{ sourceId: 'sk:source:plateau:99999-unknown-2025' }]);
      expect.unreachable('Should have thrown UNKNOWN_SOURCE');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('UNKNOWN_SOURCE');
    }
  });

  it('hard-aborts on all forbiddenSources IDs, commit SHAs, and quarantined file patterns', async () => {
    const { registry } = await loadSpatialSourcesRegistry(REGISTRY_PATH);

    const forbiddenProbes = [
      { sourceId: 'sk:forbidden:ext-a-project-media' },
      { sourceId: 'sk:forbidden:ext-b-compiled-tky1' },
      { sourceId: 'sk:forbidden:ext-c-unlisted-station-branding' },
      { sourceId: 'sk:forbidden:ext-e-unlicensed-repo-xbot-fgb' },
      {
        sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
        inputPath: 'external/jeantimex/tokyo/public/tiles/shinjuku/chunk.tky1',
      },
      {
        sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
        inputPath: 'vendor/Xbot.glb',
      },
      {
        sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
        inputPath: 'vendor/shinjuku.fgb',
      },
      {
        sourceId: 'sk:source:plateau:13104-bldg-lod2-2025',
        inputUrl:
          'https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/ASSETS.md',
      },
    ];

    for (const probe of forbiddenProbes) {
      try {
        enforceLicenseGate(registry, [probe]);
        expect.unreachable(`Expected FORBIDDEN_SOURCE for ${JSON.stringify(probe)}`);
      } catch (err) {
        expect(err).toBeInstanceOf(LicenseGateError);
        expect((err as LicenseGateError).code).toBe('FORBIDDEN_SOURCE');
      }
    }
  });

  it('blocks ODbL contamination in main-package and requires .odbl. filename in odbl-isolated mode', async () => {
    const { registry } = await loadSpatialSourcesRegistry(REGISTRY_PATH);
    const osmSource = registry.sources.find((s) => s.id === 'sk:source:jp:osm-geofabrik-basemap');
    expect(osmSource).toBeDefined();
    expect(osmSource ? isOdblSource(osmSource) : false).toBe(true);

    // 1. ODbL source blocked in main-package
    try {
      enforceLicenseGate(registry, [{ sourceId: 'sk:source:jp:osm-geofabrik-basemap' }], {
        outputTarget: 'main-package',
      });
      expect.unreachable('Should have blocked ODbL in main-package');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('ODBL_CONTAMINATION');
    }

    // 2. ODbL path smuggling via non-ODbL sourceId also blocked in main-package
    try {
      enforceLicenseGate(
        registry,
        [
          {
            sourceId: 'sk:source:plateau:13104-tran-lod3-2025',
            inputPath: 'data/kanto-latest.osm.pbf',
          },
        ],
        { outputTarget: 'main-package' },
      );
      expect.unreachable('Should have blocked .osm.pbf smuggling');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('ODBL_CONTAMINATION');
    }

    // 3. ODbL in odbl-isolated mode WITHOUT .odbl. filename is still rejected
    try {
      enforceLicenseGate(registry, [{ sourceId: 'sk:source:jp:osm-geofabrik-basemap' }], {
        outputTarget: 'odbl-isolated',
        outputFilename: 'kanto-basemap.pmtiles',
      });
      expect.unreachable('Should require .odbl. filename');
    } catch (err) {
      expect((err as LicenseGateError).code).toBe('ODBL_CONTAMINATION');
    }

    // 4. ODbL in odbl-isolated mode WITH .odbl. filename passes cleanly
    const isolatedReport = enforceLicenseGate(
      registry,
      [{ sourceId: 'sk:source:jp:osm-geofabrik-basemap' }],
      {
        outputTarget: 'odbl-isolated',
        outputFilename: 'kanto-basemap.odbl.pmtiles',
      },
    );
    expect(isolatedReport.passed).toBe(true);
    expect(isolatedReport.verifiedSources[0]?.isOdbl).toBe(true);
  });
});
