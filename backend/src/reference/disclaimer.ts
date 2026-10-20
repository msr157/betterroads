/** Shown with every public authority row. Do not soften this. */
export const AUTHORITY_DISCLAIMER =
  'BetterRoads does not verify who maintains a road. This can be wrong, incomplete, or out of date. Schedule rows repeat a ministry publication and link to it. A national-highway stretch may actually sit with NHAI, a state public-works department, NHIDCL, the Border Roads Organisation, or a concessionaire. A state department link is that department’s homepage, not proof it holds this stretch. Mapped rows repeat OpenStreetMap ways. They are not an official assignment of who maintains the road. LGD places reflect official administrative geography, not who repairs a street. PMGSY summaries cover rural scheme works by district, not every urban municipal tender. NHAI field units are office jurisdictions from published reports, not a live stretch-assignment map.';

export const OSM_INDIA_SOURCE = {
  id: 'osm-india-geofabrik',
  title: 'OpenStreetMap India road ways',
  publisher: 'OpenStreetMap contributors',
  url: 'https://download.geofabrik.de/asia/india-latest.osm.pbf',
  pageUrl: 'https://www.openstreetmap.org/copyright',
  asOf: 'Geofabrik India extract',
} as const;

export const MORTH_NH_SOURCE = {
  id: 'morth-nh-schedule-2019-03-31',
  title: 'Details of National Highways as on 31 March 2019',
  publisher: 'Ministry of Road Transport and Highways, Government of India',
  url: 'https://nhai.gov.in/nhai/sites/default/files/mix_file/Details-of-National-Highways-as-on-31.03_1.pdf',
  pageUrl: 'https://morth.nic.in/national-highways-detail',
  asOf: '31 March 2019',
} as const;

export const LGD_INDIA_SOURCE = {
  id: 'lgd-india-datagov',
  title: 'Local Government Directory (LGD)',
  publisher: 'Ministry of Panchayati Raj / data.gov.in',
  url: 'https://data.gov.in/resource/local-government-directory-lgd-districts',
  pageUrl: 'https://lgd.gov.in',
  asOf: 'Local Government Directory (LGD)',
} as const;

export const PMGSY_WORKS_SOURCE = {
  id: 'pmgsy-ommas-district-works',
  title: 'PMGSY Scheme District Road Works',
  publisher: 'National Rural Infrastructure Development Agency (NRIDA), MoRD',
  url: 'https://omms.nic.in',
  pageUrl: 'https://omms.nic.in',
  asOf: 'PMGSY OMMAS Open Data',
} as const;

export const NHAI_FIELD_UNITS_SOURCE = {
  id: 'nhai-ro-piu-roster',
  title: 'NHAI Regional Offices and PIU Directory',
  publisher: 'National Highways Authority of India (NHAI)',
  url: 'https://nhai.gov.in/nhai/sites/default/files/mix_file/Annual-Report-2022-23.pdf',
  pageUrl: 'https://nhai.gov.in',
  asOf: 'NHAI Annual Report Annexure',
} as const;
