export {
  CityTileStreamManager,
  CityTileWorkerClient,
  type StreamRings,
  type TileDecoder,
  type TilePart,
  type TilePayload,
  type TileReadyEvent,
  type WorkerLike,
} from '@senkiro/city-3d-compiler/streaming';

export interface DrapedPayload {
  readonly positions: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint32Array;
}
