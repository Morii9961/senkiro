export {
  type BuildTicketFromCandidateInput,
  buildCommemorativeTicketFromCandidate,
  type CityZoneDefinition,
  type CityZoneResolutionInput,
  type JrArticle86EndpointEvidence,
  resolveTicketDisplayEndpoints,
  type TicketEndpointResolution,
  VERIFIED_JR_CITY_ZONES,
} from './city-zone.ts';
export {
  createSvgBlob,
  downloadBlob,
  exportPosterPng,
  exportPosterSvg,
  exportTicketPng,
  exportTicketSvg,
  type PngExportOptions,
  type RasterizedPngResult,
  rasterizeSvgToPng,
} from './export.ts';
export {
  escapeXml,
  inspectRenderedSvgSafety,
  type RenderedSvgSafetyReport,
  type TicketRenderOptions,
  type TicketRenderTheme,
  validateCommemorativeTicketStrict,
  validatePosterInputStrict,
  validateRenderOptions,
} from './guard.ts';
export { estimateTextUnits, type WrappedTicketText, wrapTicketText } from './layout-text.ts';
export { renderPosterSvg } from './render-poster.ts';
export { type RenderedSvgArtifact, renderTicketSvg } from './render-ticket.ts';
export {
  POSTER_SPEC,
  TICKET_TEMPLATE_SPECS,
  type TicketPalette,
  type TicketTemplateSpec,
} from './templates/specs.ts';
