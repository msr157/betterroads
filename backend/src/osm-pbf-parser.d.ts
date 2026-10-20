declare module 'osm-pbf-parser' {
  import type { Duplex } from 'node:stream';
  export default function parseOsm(): Duplex;
}
