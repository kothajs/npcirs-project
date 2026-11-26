const CITY_PREFIX_PATTERN = /^(?:(?:(?:ст|г|д|с|п|к)\.|клх)(?: |$))+/iu;

export function normalizeCity(value) {
  return typeof value === 'string'
    ? value.trim().replace(/\s+/gu, ' ').replace(CITY_PREFIX_PATTERN, '')
    : '';
}
