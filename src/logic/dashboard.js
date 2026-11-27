import { APPEAL_CATEGORIES, getCitizenRecord, isOverdue } from './citizen.js';
import { normalizeCity } from './city.js';

const MAIN_CITIES = [
	'Москва',
	'Санкт-Петербург',
	'Новосибирск',
	'Екатеринбург',
	'Казань',
];
export { APPEAL_CATEGORIES };

function validDay(value) {
	if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value))
		return false;
	const date = new Date(`${value}T00:00:00Z`);
	return Number.isFinite(+date) && date.toISOString().slice(0, 10) === value;
}

export function summarize(records, changes, today, months) {
	const buckets = new Map();
	const [year, month] = today.split('-').map(Number);
	for (let offset = months - 1; offset >= 0; offset--) {
		const key = new Date(Date.UTC(year, month - 1 - offset, 1))
			.toISOString()
			.slice(0, 7);
		buckets.set(key, {
			month: key,
			received: 0,
			closed: 0,
			byCategory: Object.fromEntries(
				APPEAL_CATEGORIES.map((category) => [category, 0])
			),
		});
	}
	const categories = new Map(
		APPEAL_CATEGORIES.map((category) => [category, 0])
	);
	const cityCounts = new Map();
	let open = 0;
	let periodOpen = 0;
	let overdue = 0;
	let closed = 0;
	let closedToday = 0;
	let receivedToday = 0;
	const start = buckets.keys().next().value + '-01';
	const appeals = [];
	const periodCategories = new Map();
	const hours = Array.from({ length: 24 }, (_, hour) => ({
		name: `${String(hour).padStart(2, '0')}:00`,
		count: 0,
	}));
	for (const record of records) {
		const citizen = record.appeals ? record : getCitizenRecord(record, changes);
		const city = normalizeCity(citizen.city);
		if (city) cityCounts.set(city, (cityCounts.get(city) || 0) + 1);
		for (const appeal of citizen.appeals) {
			if (!validDay(appeal.receivedAt) || appeal.receivedAt > today) continue;
			const receivedBucket = buckets.get(appeal.receivedAt.slice(0, 7));
			if (appeal.receivedAt === today) receivedToday++;
			if (receivedBucket) {
				appeals.push({
					...appeal,
					citizenId: citizen.id,
					citizenName: citizen.name,
				});
				const category = appeal.category || 'Не указана';
				periodCategories.set(
					category,
					(periodCategories.get(category) || 0) + 1
				);
				if (/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(appeal.receivedTime)) {
					hours[Number(appeal.receivedTime.slice(0, 2))].count++;
				}
			}
			if (receivedBucket) {
				receivedBucket.received++;
				if (Object.hasOwn(receivedBucket.byCategory, appeal.category))
					receivedBucket.byCategory[appeal.category]++;
			}
			if (appeal.status !== 'Закрыто') {
				open++;
				if (isOverdue(appeal, today)) overdue++;
				if (receivedBucket) {
					periodOpen++;
					const category = appeal.category || 'Не указана';
					categories.set(category, (categories.get(category) || 0) + 1);
				}
			} else {
				if (!validDay(appeal.closedAt) || appeal.closedAt < appeal.receivedAt)
					continue;
				if (appeal.closedAt === today) closedToday++;
				const closedBucket = buckets.get(appeal.closedAt.slice(0, 7));
				if (appeal.closedAt <= today && appeal.closedAt >= start) closed++;
				if (closedBucket && appeal.closedAt <= today) closedBucket.closed++;
			}
		}
	}
	const totalCitizens = records.length;
	const cityRows = MAIN_CITIES.map((name) => ({
		name,
		count: cityCounts.get(name) || 0,
	}));
	const otherCount =
		totalCitizens - cityRows.reduce((total, city) => total + city.count, 0);
	cityRows.push({ name: 'Другие', count: otherCount });

	return {
		citizens: totalCitizens,
		start,
		receivedToday,
		periodOpen,
		periodOverdue: appeals.filter(
			(appeal) => appeal.status !== 'Закрыто' && isOverdue(appeal, today)
		).length,
		closedToday,
		hours,
		periodCategories: [...periodCategories].map(([name, count]) => ({
			name,
			count,
		})),
		appeals: appeals.sort(
			(a, b) =>
				b.receivedAt.localeCompare(a.receivedAt) ||
				(b.receivedTime || '').localeCompare(a.receivedTime || '')
		),
		open,
		overdue,
		closed,
		trend: [...buckets.values()].map(({ month, received, closed }) => ({
			month,
			received,
			closed,
		})),
		receivedByCategory: [...buckets.values()].map(
			({ month, received, byCategory }) => ({
				month,
				...byCategory,
				total: received,
			})
		),
		categories: [...categories]
			.map(([name, count]) => ({ name, count }))
			.sort(
				(first, second) =>
					second.count - first.count ||
					first.name.localeCompare(second.name, 'ru')
			),
		cities: cityRows.map((row) => ({
			...row,
			percent: totalCitizens ? (row.count / totalCitizens) * 100 : 0,
		})),
	};
}
