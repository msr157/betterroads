"""Write driveable highway ways to a smaller PBF for the database import."""
import os
import sys
import osmium

DRIVEABLE = {
    'motorway', 'motorway_link',
    'trunk', 'trunk_link',
    'primary', 'primary_link',
    'secondary', 'secondary_link',
    'tertiary', 'tertiary_link',
    'unclassified', 'residential', 'living_street',
    'service', 'road', 'busway', 'track',
}


class Filter(osmium.SimpleHandler):
    def __init__(self, writer: osmium.SimpleWriter) -> None:
        super().__init__()
        self.writer = writer
        self.kept = 0

    def way(self, way: osmium.osm.Way) -> None:
        if way.tags.get('highway') in DRIVEABLE:
            self.writer.add_way(way)
            self.kept += 1


def main() -> None:
    source, dest = sys.argv[1], sys.argv[2]
    if os.path.exists(dest):
        os.remove(dest)
    writer = osmium.SimpleWriter(dest)
    handler = Filter(writer)
    handler.apply_file(source, locations=False)
    writer.close()
    print(f'kept {handler.kept} ways', flush=True)
    if handler.kept < 200_000:
        raise SystemExit(f'only {handler.kept} ways, refusing to replace the road table')


if __name__ == '__main__':
    main()
