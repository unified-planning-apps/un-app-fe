/**
 * src/components/fieldops/labels.ts
 * English wording for values that reach the screen in French: the weather description of OpenWeatherMap, the target
 * populations of the recipes and of the nutrition model, and the names of the model variables.
 * Unknown values are shown as they are, never hidden.
 */

const plain = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9 ]+/g, ' ').replace(/\s+/g, ' ').trim()
const capital = (s: string) => (s ? s.charAt(0).toUpperCase() + s.slice(1) : s)

// ---------------------------------------------------------------------------------------------- weather
const WEATHER: Record<string, string> = {
  'ciel degage': 'Clear sky', 'peu nuageux': 'Few clouds', 'partiellement nuageux': 'Scattered clouds', 'nuageux': 'Broken clouds', 'couvert': 'Overcast',
  'legere pluie': 'Light rain', 'pluie moderee': 'Moderate rain', 'forte pluie': 'Heavy rain', 'tres forte pluie': 'Very heavy rain', 'pluie extreme': 'Extreme rain', 'pluie verglacante': 'Freezing rain',
  'averse de pluie legere': 'Light shower rain', 'averse de pluie': 'Shower rain', 'forte averse de pluie': 'Heavy shower rain', 'averse de pluie irreguliere': 'Ragged shower rain',
  'bruine legere': 'Light drizzle', 'bruine': 'Drizzle', 'bruine dense': 'Heavy drizzle', 'bruine legere et pluie': 'Light drizzle and rain', 'bruine et pluie': 'Drizzle and rain', 'forte pluie et bruine': 'Heavy rain and drizzle',
  'orage': 'Thunderstorm', 'orage leger': 'Light thunderstorm', 'orage violent': 'Heavy thunderstorm', 'orage irregulier': 'Ragged thunderstorm',
  'orage avec pluie legere': 'Thunderstorm with light rain', 'orage avec pluie': 'Thunderstorm with rain', 'orage avec fortes pluies': 'Thunderstorm with heavy rain',
  'brume': 'Mist', 'brouillard': 'Fog', 'brume seche': 'Haze', 'fumee': 'Smoke', 'poussiere': 'Dust', 'sable': 'Sand', 'cendres volcaniques': 'Volcanic ash', 'grains': 'Squalls', 'tornade': 'Tornado',
  'neige': 'Snow', 'legeres chutes de neige': 'Light snow', 'fortes chutes de neige': 'Heavy snow',
}
const WEATHER_WORDS: Record<string, string> = {
  ciel: 'sky', degage: 'clear', nuageux: 'cloudy', pluie: 'rain', legere: 'light', legeres: 'light', forte: 'heavy', fortes: 'heavy', moderee: 'moderate', averse: 'shower',
  orage: 'thunderstorm', brume: 'mist', bruine: 'drizzle', avec: 'with', et: 'and', de: 'of', tres: 'very',
}

export function weatherDescription(text: string | null | undefined): string {
  if (!text) return ''
  const key = plain(text)
  if (WEATHER[key]) return WEATHER[key]
  const words = key.split(' ')
  return words.every((w) => WEATHER_WORDS[w]) ? capital(words.map((w) => WEATHER_WORDS[w]).join(' ')) : text
}

// ---------------------------------------------------------------------------------------------- populations
const FRENCH_MARKERS = /enfant|femme|mois|\bans\b|\bfamille|menage|enceinte|allait|moins de/
const TARGETS: Record<string, string> = {
  children_6_23m: 'Children 6 to 23 months', children_2_5y: 'Children 2 to 5 years', pregnant_women: 'Pregnant and breastfeeding women', family: 'Family',
}

/** A target population, from its code or from its French wording (the recipes written before the application was in English). */
export function targetLabel(value: string | null | undefined): string {
  if (!value) return ''
  if (TARGETS[value]) return TARGETS[value]
  const t = plain(value)
  if (!FRENCH_MARKERS.test(t)) return value            // already English (or unknown): shown as it is
  if (/enceinte|allait/.test(t)) return TARGETS.pregnant_women
  if (/\bfamil/.test(t)) return TARGETS.family
  if (/\b6\b.*\b23\b/.test(t)) return TARGETS.children_6_23m
  if (/\b2\b.*\b5\b/.test(t)) return TARGETS.children_2_5y
  return value
}

/** A group named by the nutrition model, for example "Ménages en insécurité alimentaire sévère". */
export function groupLabel(value: string): string {
  const known = targetLabel(value)
  if (known !== value) return known
  const t = plain(value)
  if (!FRENCH_MARKERS.test(t)) return value
  if (/menage/.test(t) && /insecurite alimentaire/.test(t)) return /severe/.test(t) ? 'Households with severe food insecurity' : 'Food-insecure households'
  if (/moins de 5/.test(t)) return 'Children under 5'
  return value
}

// ---------------------------------------------------------------------------------------------- model variables
const FEATURES: Record<string, string> = {
  incidence_lag2: 'Incidence 2 weeks ago', incidence_lag4: 'Incidence 4 weeks ago', incidence_lag8: 'Incidence 8 weeks ago',
  cas_lag2: 'Cases 2 weeks ago', cas_lag4: 'Cases 4 weeks ago', cas_lag8: 'Cases 8 weeks ago',
  tdr_lag2: 'Test positivity 2 weeks ago', tdr_lag4: 'Test positivity 4 weeks ago', tdr_lag8: 'Test positivity 8 weeks ago',
  altitude_m: 'Altitude', temp_moy_c: 'Mean temperature', precipitations_mm: 'Rainfall', humidite_pct: 'Humidity',
  ndvi: 'Vegetation index', semaine_iso: 'Week of the year', facteur_saisonnier: 'Seasonal factor', endemicite: 'Endemicity level',
  precipitations_30j_mm: 'Rainfall, last 30 days', precipitations_7j_mm: 'Rainfall, last 7 days',
}
const FEATURE_WORDS: Record<string, string> = {
  precipitations: 'rainfall', precipitation: 'rainfall', temperature: 'temperature', temp: 'temperature', moy: 'mean', humidite: 'humidity', pct: '%',
  ndvi: 'NDVI', semaine: 'week', saison: 'season', saisonnier: 'seasonal', facteur: 'factor', cas: 'cases', taux: 'rate', indice: 'index', prix: 'price', denrees: 'food',
  consommation: 'consumption', alimentaire: 'food', densite: 'density', sante: 'health', acces: 'access', pauvrete: 'poverty', enfants: 'children', moins: 'under',
  mois: 'months', ans: 'years', paludisme: 'malaria', positivite: 'positivity', deces: 'deaths', endemicite: 'endemicity', pop: 'population', incidence: 'incidence',
}

export function featureLabel(name: string): string {
  if (FEATURES[name]) return FEATURES[name]
  const text = plain(name.replace(/_/g, ' '))
    .split(' ')
    .map((w) => FEATURE_WORDS[w] ?? (/^\d+j$/.test(w) ? `${w.slice(0, -1)} days` : w))
    .join(' ')
    .replace(/^(\S+(?: \S+)?) (\d+) days(?: mm)?$/, '$1, last $2 days')
  return capital(text)
}
