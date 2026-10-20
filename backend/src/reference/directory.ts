/**
 * Official homepages checked with HTTP HEAD on 20 Oct 2026.
 * A missing state means we do not yet have a homepage that answered.
 * These rows are a directory, not an assignment of any particular road.
 */
export type AuthorityDirectoryEntry = {
  id: string;
  name: string;
  kind: 'ministry' | 'national_agency' | 'state_department';
  jurisdiction: string;
  websiteUrl: string;
  roleNote: string;
  /** When set, offer this homepage next to stretches in that state. */
  stateUt: string | null;
};

export const AUTHORITY_DIRECTORY: AuthorityDirectoryEntry[] = [
  {
    id: 'morth',
    name: 'Ministry of Road Transport and Highways',
    kind: 'ministry',
    jurisdiction: 'India',
    websiteUrl: 'https://morth.nic.in/',
    roleNote: 'Publishes the National Highway schedule and is the ministry for National Highways. This is not a field-crew assignment for a single stretch.',
    stateUt: null,
  },
  {
    id: 'nhai',
    name: 'National Highways Authority of India',
    kind: 'national_agency',
    jurisdiction: 'India',
    websiteUrl: 'https://nhai.gov.in/',
    roleNote: 'Implements National Highway stretches entrusted to it. The 2019 schedule does not say which stretches those are.',
    stateUt: null,
  },
  {
    id: 'nhidcl',
    name: 'National Highways and Infrastructure Development Corporation',
    kind: 'national_agency',
    jurisdiction: 'India',
    websiteUrl: 'https://nhidcl.com/',
    roleNote: 'Builds and maintains some National Highway stretches, often in the north-east and hill states. Not named per stretch in the 2019 schedule.',
    stateUt: null,
  },
  {
    id: 'bro',
    name: 'Border Roads Organisation',
    kind: 'national_agency',
    jurisdiction: 'India',
    websiteUrl: 'https://bro.gov.in/',
    roleNote: 'Maintains some border and strategic roads. Not named per stretch in the 2019 schedule.',
    stateUt: null,
  },
  {
    id: 'pwd-maharashtra',
    name: 'Public Works Department, Maharashtra',
    kind: 'state_department',
    jurisdiction: 'Maharashtra',
    websiteUrl: 'https://pwd.maharashtra.gov.in/',
    roleNote: 'State roads in Maharashtra are generally with this department. It may also hold some National Highway stretches entrusted by the ministry. That is not confirmed for any row.',
    stateUt: 'Maharashtra',
  },
  {
    id: 'pwd-tamil-nadu',
    name: 'Highways Department, Tamil Nadu',
    kind: 'state_department',
    jurisdiction: 'Tamil Nadu',
    websiteUrl: 'https://www.tnhighways.tn.gov.in/',
    roleNote: 'State highways in Tamil Nadu are generally with this department. Not confirmed as the maintainer of a National Highway row.',
    stateUt: 'Tamil Nadu',
  },
  {
    id: 'pwd-rajasthan',
    name: 'Public Works Department, Rajasthan',
    kind: 'state_department',
    jurisdiction: 'Rajasthan',
    websiteUrl: 'https://pwd.rajasthan.gov.in/',
    roleNote: 'State roads in Rajasthan are generally with this department. Not confirmed as the maintainer of a National Highway row.',
    stateUt: 'Rajasthan',
  },
  {
    id: 'pwd-delhi',
    name: 'Public Works Department, Delhi',
    kind: 'state_department',
    jurisdiction: 'Delhi',
    websiteUrl: 'https://www.pwddelhi.gov.in/',
    roleNote: 'Delhi PWD homepage. Not confirmed as the maintainer of a National Highway row.',
    stateUt: 'Delhi',
  },
  {
    id: 'pwd-west-bengal',
    name: 'Public Works Department, West Bengal',
    kind: 'state_department',
    jurisdiction: 'West Bengal',
    websiteUrl: 'https://wbpwd.gov.in/',
    roleNote: 'State roads in West Bengal are generally with this department. Not confirmed as the maintainer of a National Highway row.',
    stateUt: 'West Bengal',
  },
  {
    id: 'pwd-himachal',
    name: 'Public Works Department, Himachal Pradesh',
    kind: 'state_department',
    jurisdiction: 'Himachal Pradesh',
    websiteUrl: 'https://hppwd.hp.gov.in/',
    roleNote: 'State roads in Himachal Pradesh are generally with this department. Not confirmed as the maintainer of a National Highway row.',
    stateUt: 'Himachal Pradesh',
  },
];

export function stateDepartment(stateUt: string): AuthorityDirectoryEntry | null {
  return AUTHORITY_DIRECTORY.find((entry) => entry.stateUt === stateUt) ?? null;
}
