import { useState, type FormEvent } from 'react';
import { fetchAuthorityRoadsGeojson, fetchHighways, type AuthorityRoadsGeojson, type HighwayLookup } from './api';

type Props = {
  onClose: () => void;
  onAuthorityGeo?: (geo: AuthorityRoadsGeojson | null, meta: { conflictNote?: string; geometryAvailable: boolean }) => void;
};

export default function AuthorityLookup({ onClose, onAuthorityGeo }: Props) {
  const [nh, setNh] = useState('');
  const [district, setDistrict] = useState('');
  const [state, setState] = useState('');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<HighwayLookup | null>(null);
  const [failed, setFailed] = useState(false);
  const [geoNote, setGeoNote] = useState<string | null>(null);

  async function lookup(event: FormEvent) {
    event.preventDefault();
    setLoading(true);
    setFailed(false);
    setGeoNote(null);
    try {
      const highways = await fetchHighways(nh, state, district);
      setResult(highways);
      try {
        const geo = await fetchAuthorityRoadsGeojson(nh, state);
        onAuthorityGeo?.(geo, {
          conflictNote: geo.conflictNote,
          geometryAvailable: geo.geometryAvailable,
        });
        if (!geo.geometryAvailable) {
          setGeoNote(
            'No mapped geometry is stored for this query yet. Schedule and directory rows still list responsibility sources; citizen RQI paint is unchanged.',
          );
        } else {
          setGeoNote(
            geo.conflictNote
            ?? 'Dashed amber on the map is OpenStreetMap reference only — it does not replace road-condition evidence.',
          );
        }
      } catch {
        onAuthorityGeo?.(null, { geometryAvailable: false });
        setGeoNote('Authority geometry overlay could not be loaded.');
      }
    } catch {
      setFailed(true);
      onAuthorityGeo?.(null, { geometryAvailable: false });
    } finally {
      setLoading(false);
    }
  }

  const hasAnyResults =
    result &&
    (result.stretches.length > 0 ||
      (result.places?.length ?? 0) > 0 ||
      (result.districtWorks?.length ?? 0) > 0 ||
      (result.fieldUnits?.length ?? 0) > 0);

  return (
    <section className="map-layer-card map-authority-card">
      <div className="map-card-head">
        <h2>Who is responsible</h2>
        <button type="button" aria-label="Close" onClick={() => { onAuthorityGeo?.(null, { geometryAvailable: false }); onClose(); }}>×</button>
      </div>
      <p className="map-authority-note">
        Search a highway number, road name, or district. Schedule rows come from a ministry publication. Places come from the Local Government Directory (LGD). Rural road works come from PMGSY/OMMAS. Field units come from the NHAI roster. BetterRoads does not confirm the crew on the ground. Mapped overlays never overwrite citizen RQI paint.
      </p>
      <form onSubmit={lookup}>
        <input
          value={nh}
          onChange={(event) => setNh(event.target.value)}
          placeholder="NH 44 or road name"
          aria-label="Highway number or road name"
        />
        <input
          value={district}
          onChange={(event) => setDistrict(event.target.value)}
          placeholder="District, optional"
          aria-label="District"
        />
        <input
          value={state}
          onChange={(event) => setState(event.target.value)}
          placeholder="State, optional"
          aria-label="State or union territory"
        />
        <button type="submit" disabled={loading || (!nh.trim() && !state.trim() && !district.trim())}>
          {loading ? 'Looking…' : 'Look up'}
        </button>
      </form>
      {failed && <p className="map-authority-note">The authority list could not be loaded.</p>}
      {result && <p className="map-authority-note">{result.disclaimer}</p>}
      {geoNote && <p className="map-authority-note">{geoNote}</p>}
      {result?.hint && <p className="map-authority-note">{result.hint}</p>}
      {result?.error && <p className="map-authority-note">{result.error}</p>}

      {result?.source && result.stretches.some((stretch) => stretch.kind !== 'mapped') && (
        <p className="map-authority-note">
          Schedule: <a href={result.source.url}>{result.source.title}</a>
          {' '}({result.source.asOf}). Also listed on <a href={result.source.pageUrl}>{result.source.publisher}</a>.
        </p>
      )}
      {result?.mapSource && result.stretches.some((stretch) => stretch.kind === 'mapped') && (
        <p className="map-authority-note">
          Map: <a href={result.mapSource.pageUrl}>{result.mapSource.publisher}</a>, from the <a href={result.mapSource.url}>{result.mapSource.title}</a>. State is often missing on a single segment.
        </p>
      )}
      {result?.placesSource && (result.places?.length ?? 0) > 0 && (
        <p className="map-authority-note">
          Place Directory: <a href={result.placesSource.url}>{result.placesSource.title}</a> ({result.placesSource.asOf}) via <a href={result.placesSource.pageUrl}>{result.placesSource.publisher}</a>.
        </p>
      )}
      {result?.worksSource && (result.districtWorks?.length ?? 0) > 0 && (
        <p className="map-authority-note">
          Rural Works: <a href={result.worksSource.url}>{result.worksSource.title}</a> ({result.worksSource.asOf}) via <a href={result.worksSource.pageUrl}>{result.worksSource.publisher}</a>.
        </p>
      )}
      {result?.fieldUnitsSource && (result.fieldUnits?.length ?? 0) > 0 && (
        <p className="map-authority-note">
          NHAI Field Units: <a href={result.fieldUnitsSource.url}>{result.fieldUnitsSource.title}</a> ({result.fieldUnitsSource.asOf}) via <a href={result.fieldUnitsSource.pageUrl}>{result.fieldUnitsSource.publisher}</a>.
        </p>
      )}

      {result && result.stretches.length > 0 && (
        <div>
          <h4 className="map-section-head">Highways & Road Segments</h4>
          {result.stretches.map((stretch) => (
            <article key={stretch.id ?? `${stretch.kind}-${stretch.nhNumber}-${stretch.stateUt}-${stretch.description}`}>
              {stretch.kind === 'mapped' ? (
                <>
                  <h3>{stretch.roadName || stretch.description}{stretch.roadClass ? ` · ${stretch.roadClass.replace(/_/g, ' ')}` : ''}</h3>
                  {stretch.nhNumber && <p>Number on the map: {stretch.nhNumber}.</p>}
                  {stretch.stateUt && <p>{stretch.stateUt}</p>}
                  <p>{stretch.description}</p>
                  <p>
                    <a href={stretch.authorityUrl}>{stretch.authorityName}</a>. {stretch.authorityNote}
                  </p>
                  <p><a href={stretch.sourceUrl}>Open this segment on the map</a></p>
                </>
              ) : (
                <>
                  <h3>NH {stretch.nhNumber} · {stretch.stateUt}</h3>
                  <p>{stretch.lengthKm == null ? 'Length not in this row.' : `${stretch.lengthKm.toLocaleString('en-IN')} km in this state, in the published schedule.`}</p>
                  <p>{stretch.description}</p>
                  <p>
                    Published by <a href={stretch.authorityUrl}>{stretch.authorityName}</a>. {stretch.authorityNote}
                  </p>
                  {stretch.oldNhNumber && <p>Older number in that document: {stretch.oldNhNumber}.</p>}
                  {stretch.stateDepartmentUrl && stretch.stateDepartmentName && (
                    <p>
                      State homepage, not a confirmed assignment: <a href={stretch.stateDepartmentUrl}>{stretch.stateDepartmentName}</a>. {stretch.stateDepartmentNote}
                    </p>
                  )}
                  <p><a href={stretch.sourceUrl}>Open the source document</a> · dated {stretch.sourceAsOf}</p>
                </>
              )}
            </article>
          ))}
        </div>
      )}

      {result && result.places && result.places.length > 0 && (
        <div>
          <h4 className="map-section-head">LGD Places & Administrative Hierarchy</h4>
          {result.places.map((place) => (
            <article key={place.id}>
              <h3>{place.name} · <span style={{ textTransform: 'uppercase', fontSize: '0.8em' }}>{place.kind}</span></h3>
              <p>State / UT: {place.stateUt}</p>
              <p>Official LGD Code: {place.lgdCode}{place.census2011Code ? ` · Census 2011 Code: ${place.census2011Code}` : ''}</p>
              {place.nameLocal && <p>Local Name: {place.nameLocal}</p>}
              <p className="map-authority-note">Administrative jurisdiction boundary, not road maintenance crew.</p>
            </article>
          ))}
        </div>
      )}

      {result && result.districtWorks && result.districtWorks.length > 0 && (
        <div>
          <h4 className="map-section-head">Rural Road Works (PMGSY / OMMAS)</h4>
          {result.districtWorks.map((work) => (
            <article key={work.id}>
              <h3>{work.districtName} · {work.stateUt} ({work.scheme})</h3>
              <p><strong>{work.roadCount.toLocaleString('en-IN')}</strong> rural roads sanctioned / completed</p>
              <p>Total scheme length: <strong>{work.lengthKm.toLocaleString('en-IN')} km</strong></p>
              {work.expenditure != null && (
                <p>Recorded expenditure: ₹{work.expenditure.toLocaleString('en-IN')} Lakhs</p>
              )}
              <p>
                <a href={work.sourceUrl} target="_blank" rel="noreferrer">Open PMGSY OMMAS portal</a> · as of {work.asOf}
              </p>
            </article>
          ))}
        </div>
      )}

      {result && result.fieldUnits && result.fieldUnits.length > 0 && (
        <div>
          <h4 className="map-section-head">NHAI Regional Offices & PIUs</h4>
          {result.fieldUnits.map((unit) => (
            <article key={unit.id}>
              <h3>{unit.name} · {unit.stateUt}</h3>
              <p>
                Agency: <strong>{unit.agency.toUpperCase()}</strong> · {unit.unitKind === 'regional_office' ? 'Regional Office (RO)' : 'Project Implementation Unit (PIU)'}
              </p>
              <p>
                <a href={unit.sourceUrl} target="_blank" rel="noreferrer">NHAI official portal</a> · {unit.sourceAsOf}
              </p>
            </article>
          ))}
        </div>
      )}

      {result && !result.hint && !result.error && !hasAnyResults && (
        <p className="map-authority-note">
          Nothing matched. Try the road’s name, a national highway number such as NH 44, or a district name such as Pune or Varanasi.
        </p>
      )}
    </section>
  );
}
