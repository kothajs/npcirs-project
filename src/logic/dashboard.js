import { APPEAL_CATEGORIES, getCitizenRecord, isOverdue } from './citizen.js';
import { normalizeCity } from './city.js';

const MAIN_CITIES = ['Москва', 'Санкт-Петербург', 'Новосибирск', 'Екатеринбург', 'Казань'];
export { APPEAL_CATEGORIES };

export function summarize(records, changes, today, months) {
  const buckets = new Map();
  const [year, month] = today.split('-').map(Number);
  for (let offset = months - 1; offset >= 0; offset--) {
    const key = new Date(Date.UTC(year, month - 1 - offset, 1)).toISOString().slice(0, 7);
    buckets.set(key, {
      month: key,
      received: 0,
      closed: 0,
      byCategory: Object.fromEntries(APPEAL_CATEGORIES.map((category) => [category, 0])),
    });
  }
  const categories = new Map(APPEAL_CATEGORIES.map((category) => [category, 0]));
  const cityCounts = new Map();
  let open = 0;
  let overdue = 0;
  let closed = 0;
  for (const record of records) {
    const citizen = record.appeals ? record : getCitizenRecord(record, changes);
    const city = normalizeCity(citizen.city);
    if (city) cityCounts.set(city, (cityCounts.get(city) || 0) + 1);
    for (const appeal of citizen.appeals) {
      const receivedBucket = buckets.get(appeal.receivedAt.slice(0, 7));
      if (appeal.receivedAt > today) continue;
      if (receivedBucket) {
        receivedBucket.received++;
        if (categories.has(appeal.category)) receivedBucket.byCategory[appeal.category]++;
      }
      if (appeal.status !== 'Закрыто') {
        open++;
        if (isOverdue(appeal, today)) overdue++;
        if (categories.has(appeal.category)) categories.set(appeal.category, categories.get(appeal.category) + 1);
      } else {
        const closedBucket = buckets.get(appeal.closedAt?.slice(0, 7));
        if (closedBucket && appeal.closedAt <= today) {
          closedBucket.closed++;
          closed++;
        }
      }
    }
  }
  const totalCitizens = records.length;
  const cityRows = MAIN_CITIES.map((name) => ({ name, count: cityCounts.get(name) || 0 }));
  const otherCount = totalCitizens - cityRows.reduce((total, city) => total + city.count, 0);
  cityRows.push({ name: 'Другие', count: otherCount });

  return {
    citizens: totalCitizens,
    open,
    overdue,
    closed,
    trend: [...buckets.values()].map(({ month, received, closed }) => ({ month, received, closed })),
    receivedByCategory: [...buckets.values()].map(({ month, received, byCategory }) => ({
      month, ...byCategory, total: received,
    })),
    categories: APPEAL_CATEGORIES
      .map((name) => ({ name, count: categories.get(name) || 0 }))
      .sort((first, second) => second.count - first.count || first.name.localeCompare(second.name, 'ru')),
    cities: cityRows.map((row) => ({
      ...row, percent: totalCitizens ? row.count / totalCitizens * 100 : 0,
    })),
  };
}
