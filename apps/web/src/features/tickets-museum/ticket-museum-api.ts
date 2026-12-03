/**
 * Single workspace bridge seam for `@senkiro/ticket-museum`.
 * P3-S2 keeps `apps/web/package.json` untouched per ownedPaths; during Wave 2 integration,
 * W2 adds `"@senkiro/ticket-museum": "workspace:*"` to `apps/web/package.json` and may
 * switch this import path to `'@senkiro/ticket-museum'`.
 */
export {
  type BuildTicketFromCandidateInput,
  buildCommemorativeTicketFromCandidate,
  type CityZoneDefinition,
  type CityZoneResolutionInput,
  createSvgBlob,
  downloadBlob,
  exportPosterPng,
  exportPosterSvg,
  exportTicketPng,
  exportTicketSvg,
  inspectRenderedSvgSafety,
  type JrArticle86EndpointEvidence,
  type PngExportOptions,
  POSTER_SPEC,
  type RasterizedPngResult,
  type RenderedSvgArtifact,
  type RenderedSvgSafetyReport,
  rasterizeSvgToPng,
  renderPosterSvg,
  renderTicketSvg,
  resolveTicketDisplayEndpoints,
  TICKET_TEMPLATE_SPECS,
  type TicketEndpointResolution,
  type TicketPalette,
  type TicketRenderOptions,
  type TicketRenderTheme,
  type TicketTemplateSpec,
  VERIFIED_JR_CITY_ZONES,
  validateCommemorativeTicketStrict,
  validatePosterInputStrict,
  validateRenderOptions,
} from '../../../../../packages/ticket-museum/src/index.ts';
