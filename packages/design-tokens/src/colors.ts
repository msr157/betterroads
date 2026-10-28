/** Shared BetterRoads brand tokens — one saffron accent, no purple AI UI. */
export const colors = {
  saffron: '#e0611c',
  saffronFlag: '#ff9933',
  saffronLift: '#f07f33',
  saffronSoft: '#faeadd',
  green: '#1b7a43',
  flagGreen: '#138808',
  paper: '#ffffff',
  ink: '#0a0a0a',
  ink2: '#52504c',
  obsidian: '#0a0a0a',
  obsidian2: '#121211',
  warn: '#fab219',
  danger: '#d03b3b',
} as const;

export type BrandColor = (typeof colors)[keyof typeof colors];
