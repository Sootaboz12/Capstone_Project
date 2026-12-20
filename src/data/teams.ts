export interface Team {
  id: string
  abbr: string
  city: string
  name: string
  colors: { primary: string; secondary: string }
}

export const teams: Team[] = [
  { id: 'buf', abbr: 'BUF', city: 'Buffalo', name: 'Bills', colors: { primary: '#00338D', secondary: '#C60C30' } },
  { id: 'mia', abbr: 'MIA', city: 'Miami', name: 'Dolphins', colors: { primary: '#008E97', secondary: '#F58220' } },
  { id: 'ne', abbr: 'NE', city: 'New England', name: 'Patriots', colors: { primary: '#002244', secondary: '#C60C30' } },
  { id: 'nyj', abbr: 'NYJ', city: 'New York', name: 'Jets', colors: { primary: '#125740', secondary: '#000000' } },
  { id: 'bal', abbr: 'BAL', city: 'Baltimore', name: 'Ravens', colors: { primary: '#241773', secondary: '#9E7C0C' } },
  { id: 'cin', abbr: 'CIN', city: 'Cincinnati', name: 'Bengals', colors: { primary: '#FB4F14', secondary: '#000000' } },
  { id: 'cle', abbr: 'CLE', city: 'Cleveland', name: 'Browns', colors: { primary: '#311D00', secondary: '#FF3C00' } },
  { id: 'pit', abbr: 'PIT', city: 'Pittsburgh', name: 'Steelers', colors: { primary: '#FFB612', secondary: '#101820' } },
  { id: 'hou', abbr: 'HOU', city: 'Houston', name: 'Texans', colors: { primary: '#03202F', secondary: '#A71930' } },
  { id: 'ind', abbr: 'IND', city: 'Indianapolis', name: 'Colts', colors: { primary: '#002C5F', secondary: '#A2AAAD' } },
  { id: 'jax', abbr: 'JAX', city: 'Jacksonville', name: 'Jaguars', colors: { primary: '#101820', secondary: '#D7A22A' } },
  { id: 'ten', abbr: 'TEN', city: 'Tennessee', name: 'Titans', colors: { primary: '#0C2340', secondary: '#4B92DB' } },
  { id: 'den', abbr: 'DEN', city: 'Denver', name: 'Broncos', colors: { primary: '#FB4F14', secondary: '#002244' } },
  { id: 'kc', abbr: 'KC', city: 'Kansas City', name: 'Chiefs', colors: { primary: '#E31837', secondary: '#FFB81C' } },
  { id: 'lv', abbr: 'LV', city: 'Las Vegas', name: 'Raiders', colors: { primary: '#000000', secondary: '#A5ACAF' } },
  { id: 'lac', abbr: 'LAC', city: 'Los Angeles', name: 'Chargers', colors: { primary: '#0080C6', secondary: '#FFC20E' } },
  { id: 'dal', abbr: 'DAL', city: 'Dallas', name: 'Cowboys', colors: { primary: '#041E42', secondary: '#869397' } },
  { id: 'nyg', abbr: 'NYG', city: 'New York', name: 'Giants', colors: { primary: '#0B2265', secondary: '#A71930' } },
  { id: 'phi', abbr: 'PHI', city: 'Philadelphia', name: 'Eagles', colors: { primary: '#004C54', secondary: '#A5ACAF' } },
  { id: 'was', abbr: 'WAS', city: 'Washington', name: 'Commanders', colors: { primary: '#5A1414', secondary: '#FFB612' } },
  { id: 'chi', abbr: 'CHI', city: 'Chicago', name: 'Bears', colors: { primary: '#0B162A', secondary: '#C83803' } },
  { id: 'det', abbr: 'DET', city: 'Detroit', name: 'Lions', colors: { primary: '#0076B6', secondary: '#B0B7BC' } },
  { id: 'gb', abbr: 'GB', city: 'Green Bay', name: 'Packers', colors: { primary: '#203731', secondary: '#FFB612' } },
  { id: 'min', abbr: 'MIN', city: 'Minnesota', name: 'Vikings', colors: { primary: '#4F2683', secondary: '#FFC62F' } },
  { id: 'atl', abbr: 'ATL', city: 'Atlanta', name: 'Falcons', colors: { primary: '#A71930', secondary: '#000000' } },
  { id: 'car', abbr: 'CAR', city: 'Carolina', name: 'Panthers', colors: { primary: '#0085CA', secondary: '#101820' } },
  { id: 'no', abbr: 'NO', city: 'New Orleans', name: 'Saints', colors: { primary: '#D3BC8D', secondary: '#101820' } },
  { id: 'tb', abbr: 'TB', city: 'Tampa Bay', name: 'Buccaneers', colors: { primary: '#D50A0A', secondary: '#34302B' } },
  { id: 'ari', abbr: 'ARI', city: 'Arizona', name: 'Cardinals', colors: { primary: '#97233F', secondary: '#000000' } },
  { id: 'lar', abbr: 'LAR', city: 'Los Angeles', name: 'Rams', colors: { primary: '#003594', secondary: '#FFA300' } },
  { id: 'sf', abbr: 'SF', city: 'San Francisco', name: '49ers', colors: { primary: '#AA0000', secondary: '#B3995D' } },
  { id: 'sea', abbr: 'SEA', city: 'Seattle', name: 'Seahawks', colors: { primary: '#002244', secondary: '#69BE28' } },
]

export const teamLogos: Record<string, string> = {
  ari: '/azcardinals-com-logo.png',
  atl: '/atlantafalcons-com-logo.png',
  bal: '/baltimoreravens-com-logo.png',
  buf: '/buffalobills-com-logo.png',
  car: '/panthers-com-logo.png',
  chi: '/chicagobears-com-logo.png',
  cin: '/bengals-com-logo.png',
  cle: '/clevelandbrowns-com-logo.png',
  dal: '/dallascowboys-com-logo.png',
  den: '/denverbroncos-com-logo.png',
  det: '/detroitlions-com-logo.png',
  gb: '/packers-com-logo.png',
  hou: '/houstontexans-com-logo.png',
  ind: '/colts-com-logo.png',
  jax: '/jaguars-com-logo.png',
  kc: '/chiefs-com-logo.png',
  lv: '/raiders-com-logo.png',
  lac: '/chargers-com-logo.png',
  lar: '/therams-com-logo.png',
  mia: '/miamidolphins-com-logo.png',
  min: '/vikings-com-logo.png',
  ne: '/patriots-com-logo.png',
  no: '/neworleanssaints-com-logo.png',
  nyg: '/giants-com-logo.png',
  nyj: '/newyorkjets-com-logo.png',
  phi: '/philadelphiaeagles-com-logo.png',
  pit: '/steelers-com-logo.png',
  sf: '/49ers-com-logo.png',
  sea: '/seahawks-com-logo.png',
  tb: '/buccaneers-com-logo.png',
  ten: '/titansonline-com-logo.png',
  was: '/commanders-com-logo.png',
}

export function getTeam(id: string): Team | undefined {
  return teams.find((t) => t.id === id)
}