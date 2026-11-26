import { normalizeCity } from './city.js';

export const PAGE_SIZE = 25;

export function readRegistryParams(search) {
  const params = new URLSearchParams(search);
  const pageText = params.get('page') || '';
  const rawPage = /^\d+$/.test(pageText) ? Number(pageText) : 1;
  const direction = params.get('direction');

  return {
    query: params.get('query') || '',
    city: normalizeCity(params.get('city')),
    sort: params.get('sort') === 'name' ? 'name' : 'id',
    direction: direction === 'desc' ? 'desc' : 'asc',
    page: Number.isSafeInteger(rawPage) && rawPage > 0 ? rawPage : 1,
  };
}

export function buildRegistrySearch(state) {
  const params = new URLSearchParams();
  if (state.query) params.set('query', state.query);
  if (state.city) params.set('city', state.city);
  if (state.sort !== 'id') params.set('sort', state.sort);
  if (state.direction !== 'asc') params.set('direction', state.direction);
  if (state.page > 1) params.set('page', String(state.page));
  const result = params.toString();
  return result ? `?${result}` : '';
}

export function getFilteredCitizens(citizens, { query, city, sort, direction }) {
  const normalizedQuery = query.trim().toLocaleLowerCase('ru');
  const idQuery = /^\d+$/.test(query.trim()) ? Number(query.trim()) : null;
  const selectedCity = normalizeCity(city);
  const filteredCitizens = citizens.filter((citizen) => {
    if (selectedCity && normalizeCity(citizen.city) !== selectedCity) return false;
    if (idQuery !== null) return citizen.id === idQuery;
    return citizen.name.toLocaleLowerCase('ru').includes(normalizedQuery);
  });

  return filteredCitizens.sort((first, second) => {
    const comparison = sort === 'name'
      ? first.name.localeCompare(second.name, 'ru')
      : first.id - second.id;
    return direction === 'desc' ? -comparison : comparison;
  });
}

export function getVisiblePage(page, totalPages) {
  if (totalPages === 0) return 1;
  return Math.min(Math.max(page, 1), totalPages);
}

export function paginateCitizens(citizens, page, pageSize = PAGE_SIZE) {
  const start = (page - 1) * pageSize;
  return citizens.slice(start, start + pageSize);
}
