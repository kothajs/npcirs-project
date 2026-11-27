import { normalizeCity } from './city.js';

const STORAGE_KEY = 'npcirs-citizen-changes';

const genders = ['Мужской', 'Женский'];
const documentTypes = ['Паспорт', 'Свидетельство о рождении', 'Иной документ'];
const relationTypes = ['Супруг', 'Ребенок', 'Родитель', 'Иное'];
const recordTypes = ['Образование', 'Занятость'];
const appealStatuses = ['Новое', 'В работе', 'Закрыто'];
const weightedAppealCategories = [
	['Вывоз смешанных отходов', 24],
	['Раздельный сбор', 15],
	['Крупногабаритные отходы', 11],
	['Строительные отходы', 8],
	['Опасные отходы', 4],
	['Стихийные свалки', 9],
	['Контейнерные площадки', 12],
	['Уборка территорий', 8],
	['Зеленые насаждения', 6],
	['Загрязнение воздуха', 3],
];
export const APPEAL_CATEGORIES = Object.freeze(
	weightedAppealCategories.map(([name]) => name)
);
const appealChannels = ['Лично', 'Телефон', 'Электронная почта'];

export { appealStatuses, appealChannels };

function hashId(id, salt = 0) {
	return (
		(((Number(id) * 9301 + 49297 + salt * 233) % 233280) + 233280) % 233280
	);
}

export const DEMO_GENERATED_AT = '2026-11-25';
const DEMO_APPEAL_DISTRIBUTION = [450, 350, 150, 50];
export const DEMO_SCENARIO_COUNTS = Object.freeze({
	new: 80,
	'working-on-time': 240,
	'working-overdue': 160,
	'closed-on-time': 240,
	'closed-late': 80,
});

function seededRandom(seed) {
	let state = seed >>> 0;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 0x100000000;
	};
}

function createAppealScenarios() {
	const scenarios = Object.entries(DEMO_SCENARIO_COUNTS).flatMap(
		([scenario, count]) => Array(count).fill(scenario)
	);
	const random = seededRandom(20261125);
	for (let index = scenarios.length - 1; index > 0; index--) {
		const swapIndex = Math.floor(random() * (index + 1));
		[scenarios[index], scenarios[swapIndex]] = [
			scenarios[swapIndex],
			scenarios[index],
		];
	}
	return scenarios;
}

const appealScenarios = createAppealScenarios();
const citizenScenarioGroups = new Map();
const rankedCitizenIds = Array.from(
	{ length: 1000 },
	(_, index) => index + 1
).sort((first, second) => {
	const firstRank = seededRandom((first * 2654435761 + 20261125) >>> 0)();
	const secondRank = seededRandom((second * 2654435761 + 20261125) >>> 0)();
	return firstRank - secondRank || first - second;
});
let citizenOffset = 0;
let scenarioOffset = 0;
DEMO_APPEAL_DISTRIBUTION.forEach((citizens, count) => {
	for (let index = 0; index < citizens; index++) {
		citizenScenarioGroups.set(rankedCitizenIds[citizenOffset++], {
			count,
			start: scenarioOffset,
		});
		scenarioOffset += count;
	}
});

function selectAppealCategory(appealId) {
	let seed = 20261125;
	for (const character of appealId) {
		seed = Math.imul(seed ^ character.charCodeAt(0), 16777619);
	}
	let remaining = seededRandom(seed)() * 100;
	return weightedAppealCategories.find(
		([, weight]) => (remaining -= weight) < 0
	)[0];
}

function demoAppeals(citizenId) {
	const id = Number(citizenId);
	const random = seededRandom((id * 2654435761 + 20261125) >>> 0);
	const assignment = citizenScenarioGroups.get(id) || { count: 0, start: 0 };
	const appeals = [];
	for (let slot = 1; slot <= assignment.count; slot++) {
		const scenario = appealScenarios[assignment.start + slot - 1];
		const closed = scenario.startsWith('closed');
		const delay = scenario === 'closed-late' ? 21 : 7;
		const minAge = closed ? delay : scenario === 'working-overdue' ? 15 : 0;
		const maxAge =
			scenario === 'new' ? 7 : scenario === 'working-on-time' ? 14 : 177;
		const receivedAt = addDays(
			DEMO_GENERATED_AT,
			-(minAge + Math.floor(random() * (maxAge - minAge + 1)))
		);
		const finalDue = addDays(receivedAt, 14);
		const closedAt = closed ? addDays(receivedAt, delay) : '';
		const status = closed
			? 'Закрыто'
			: scenario === 'new'
				? 'Новое'
				: 'В работе';
		const result = closed ? 'Демонстрационный результат.' : '';
		random();
		const channel =
			appealChannels[Math.floor(random() * appealChannels.length)];
		const appealId = `demo-v2-${id}-${slot}`;
		appeals.push({
			id: appealId,
			number: `ДЕМО-${id}-${String(slot).padStart(2, '0')}`,
			receivedAt,
			subject: 'Демонстрационное обращение',
			category: selectAppealCategory(appealId),
			channel,
			description: 'Демонстрационное описание обращения.',
			dueAt: finalDue,
			status,
			result,
			closedAt,
		});
	}
	return appeals;
}

const scheduledByCitizen = new Map();
const schedule = [85, 110, 140, 95, 125, 195].flatMap((count, month) =>
	Array.from({ length: count }, () => month + 6)
);
const scheduleRandom = seededRandom(58312);
for (let index = schedule.length - 1; index > 0; index--) {
	const other = Math.floor(scheduleRandom() * (index + 1));
	[schedule[index], schedule[other]] = [schedule[other], schedule[index]];
}

rankedCitizenIds.slice(0, 500).forEach((id, index) => {
	const count = index < 300 ? 1 : index < 450 ? 2 : 3;
	const legacy = demoAppeals(id);
	const rows = Array.from({ length: count }, (_, offset) => {
		const slot = offset + 1;
		const month = schedule.pop();
		const maxDay =
			month === 11 ? 25 : new Date(Date.UTC(2026, month, 0)).getUTCDate();
		const pad = (value) => String(value).padStart(2, '0');
		const receivedAt = `2026-${pad(month)}-${pad(1 + Math.floor(scheduleRandom() * maxDay))}`;
		const hour =
			scheduleRandom() < 0.88
				? 8 + Math.floor((scheduleRandom() + scheduleRandom()) * 5)
				: Math.floor(scheduleRandom() * 24);
		const completed = addDays(
			receivedAt,
			2 + Math.floor(scheduleRandom() * 20)
		);
		const closed = completed <= DEMO_GENERATED_AT && scheduleRandom() < 0.42;
		const base = legacy[offset];
		const category =
			scheduleRandom() < 0.36
				? APPEAL_CATEGORIES[month - 6]
				: selectAppealCategory(`${id}-${slot}`);
		return {
			subject: 'Демонстрационное обращение',
			description: 'Демонстрационное описание обращения.',
			channel: appealChannels[(id + slot) % appealChannels.length],
			...base,
			id: `demo-v3-${id}-${slot}`,
			number: `ДЕМО-26-${id}-${pad(slot)}`,
			category,
			receivedAt,
			receivedTime: `${pad(hour)}:${pad(Math.floor(scheduleRandom() * 60))}`,
			dueAt: addDays(receivedAt, 14),
			status: closed
				? 'Закрыто'
				: scheduleRandom() < 0.25
					? 'Новое'
					: 'В работе',
			closedAt: closed ? completed : '',
			result: closed ? 'Демонстрационный результат.' : '',
		};
	});
	scheduledByCitizen.set(id, rows);
});

const earlyRandom = seededRandom(260105);
const earlyParticipants = [...scheduledByCitizen.keys()];
for (let index = earlyParticipants.length - 1; index > 0; index--) {
	const other = Math.floor(earlyRandom() * (index + 1));
	[earlyParticipants[index], earlyParticipants[other]] = [
		earlyParticipants[other],
		earlyParticipants[index],
	];
}
const padEarly = (value) => String(value).padStart(2, '0');
[70, 85, 120, 95, 130].forEach((quota, index) => {
	const month = index + 1;
	const days = new Date(Date.UTC(2026, month, 0)).getUTCDate();
	for (let slot = 0; slot < quota; slot++) {
		const id = earlyParticipants.pop();
		const receivedAt = `2026-${padEarly(month)}-${padEarly(1 + Math.floor(earlyRandom() * days))}`;
		const hour =
			earlyRandom() < 0.88
				? 8 + Math.floor((earlyRandom() + earlyRandom()) * 5)
				: Math.floor(earlyRandom() * 24);
		const closed = earlyRandom() < 0.79;
		scheduledByCitizen.get(id).push({
			...demoAppeals(id)[0],
			id: `demo-v4-${id}-1`,
			number: `ДЕМО-26-${id}-04`,
			category:
				earlyRandom() < 0.25
					? APPEAL_CATEGORIES[index + 5]
					: selectAppealCategory(`early-${id}`),
			receivedAt,
			receivedTime: `${padEarly(hour)}:${padEarly(Math.floor(earlyRandom() * 60))}`,
			dueAt: addDays(receivedAt, 14),
			status: closed ? 'Закрыто' : 'В работе',
			closedAt: closed
				? addDays(receivedAt, 2 + Math.floor(earlyRandom() * 20))
				: '',
			result: closed ? 'Демонстрационный результат.' : '',
		});
	}
});

function scheduledAppeals(id) {
	const today = localDate();
	return (scheduledByCitizen.get(Number(id)) ?? [])
		.filter(({ receivedAt }) => receivedAt <= today)
		.map((row) =>
			row.closedAt > today
				? { ...row, status: 'В работе', closedAt: '', result: '' }
				: { ...row }
		);
}

function isoDate(daysFromBase) {
	const date = new Date(Date.UTC(1980, 0, 1));
	date.setUTCDate(date.getUTCDate() + daysFromBase);
	return date.toISOString().slice(0, 10);
}

function addDays(value, days) {
	const date = new Date(`${value}T00:00:00Z`);
	date.setUTCDate(date.getUTCDate() + days);
	return date.toISOString().slice(0, 10);
}

export function getDemoCitizen(citizen) {
	const id = Number(citizen.id);
	const birthDate = isoDate(hashId(id, 1) % 13000);
	const issuedAt = addDays(birthDate, 18 * 365 + (hashId(id, 11) % 2000));
	const sameAddress = hashId(id, 2) % 2 === 0;
	return {
		id,
		name: citizen.name,
		birthDate,
		gender: genders[hashId(id, 5) % genders.length],
		citizenship: 'Российская Федерация',
		note: '',
		phone: citizen.phone || '',
		email: citizen.email || '',
		city: normalizeCity(citizen.city),
		registrationAddress: `Демонстрационная улица, дом ${10 + (hashId(id, 6) % 80)}`,
		sameAddress,
		residenceAddress: sameAddress
			? ''
			: `Демонстрационный переулок, дом ${5 + (hashId(id, 7) % 40)}`,
		contactPerson: '',
		contactPhone: '',
		document: {
			type: documentTypes[hashId(id, 8) % documentTypes.length],
			series: `ДЕМО-${String(hashId(id, 9) % 10000).padStart(4, '0')}`,
			number: String(100000 + (hashId(id, 10) % 899999)),
			issuedAt: issuedAt > DEMO_GENERATED_AT ? DEMO_GENERATED_AT : issuedAt,
			issuedBy: 'Демонстрационное подразделение',
			confirmed: hashId(id, 12) % 2 === 0,
			note: '',
		},
		family: [
			{
				id: `family-${id}`,
				name: `Демонстрационный родственник ${id}`,
				relation: relationTypes[hashId(id, 13) % relationTypes.length],
				birthDate: isoDate(hashId(id, 14) % 12000),
				cohabits: hashId(id, 15) % 2 === 0,
				phone: '',
				note: '',
			},
		],
		education: [
			{
				id: `education-${id}`,
				type: recordTypes[hashId(id, 16) % recordTypes.length],
				organization: 'Демонстрационная организация',
				position: 'Специалист',
				startYear: 2005 + (hashId(id, 17) % 15),
				endYear: '',
				current: true,
				note: '',
			},
		],
		appeals: scheduledAppeals(id),
	};
}

function isPlainObject(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isStringRecord(value, fields) {
	return (
		isPlainObject(value) &&
		fields.every((field) => typeof value[field] === 'string')
	);
}

function isFamilyRow(value) {
	return (
		isStringRecord(value, [
			'id',
			'name',
			'relation',
			'birthDate',
			'phone',
			'note',
		]) && typeof value.cohabits === 'boolean'
	);
}

function isEducationRow(value) {
	return (
		isStringRecord(value, [
			'id',
			'type',
			'organization',
			'position',
			'startYear',
			'endYear',
			'note',
		]) && typeof value.current === 'boolean'
	);
}

function isDocumentPatch(value) {
	return (
		isPlainObject(value) &&
		(!('type' in value) || typeof value.type === 'string') &&
		(!('series' in value) || typeof value.series === 'string') &&
		(!('number' in value) || typeof value.number === 'string') &&
		(!('issuedAt' in value) || typeof value.issuedAt === 'string') &&
		(!('issuedBy' in value) || typeof value.issuedBy === 'string') &&
		(!('confirmed' in value) || typeof value.confirmed === 'boolean') &&
		(!('note' in value) || typeof value.note === 'string')
	);
}

const appealFields = [
	'number',
	'subject',
	'category',
	'channel',
	'description',
	'assignee',
	'receivedAt',
	'dueAt',
	'status',
	'result',
	'closedAt',
];

function isAppealPatch(value) {
	return (
		isPlainObject(value) &&
		appealFields.every(
			(field) => !(field in value) || typeof value[field] === 'string'
		) &&
		(!('deleted' in value) || typeof value.deleted === 'boolean')
	);
}

function isCitizenPatch(value) {
	if (!isPlainObject(value)) return false;
	const scalarFields = [
		'name',
		'birthDate',
		'gender',
		'citizenship',
		'note',
		'phone',
		'email',
		'city',
		'registrationAddress',
		'residenceAddress',
		'contactPerson',
		'contactPhone',
	];
	if (
		scalarFields.some(
			(field) => field in value && typeof value[field] !== 'string'
		)
	)
		return false;
	if ('sameAddress' in value && typeof value.sameAddress !== 'boolean')
		return false;
	if ('document' in value && !isDocumentPatch(value.document)) return false;
	if (
		'family' in value &&
		(!Array.isArray(value.family) || !value.family.every(isFamilyRow))
	)
		return false;
	if (
		'education' in value &&
		(!Array.isArray(value.education) || !value.education.every(isEducationRow))
	)
		return false;
	if (
		'appeals' in value &&
		(!isPlainObject(value.appeals) ||
			!Object.values(value.appeals).every(isAppealPatch))
	)
		return false;
	return true;
}

export function validateCitizenChanges(value) {
	return isPlainObject(value) && Object.values(value).every(isCitizenPatch);
}

export function readCitizenChanges() {
	try {
		const raw = localStorage.getItem(STORAGE_KEY);
		if (!raw) return {};
		const parsed = JSON.parse(raw);
		if (!validateCitizenChanges(parsed))
			throw new Error('Некорректная структура сохраненных изменений.');
		return parsed;
	} catch (error) {
		if (error.message === 'Некорректная структура сохраненных изменений.')
			throw error;
		throw new Error('Не удалось прочитать изменения из хранилища.');
	}
}

export function saveCitizenChanges(id, changes) {
	try {
		const allChanges = readCitizenChanges();
		const legacy = Object.fromEntries(
			Object.entries(allChanges[String(id)]?.appeals ?? {}).filter(
				([key, value]) => key === `appeal-${id}` || value.deleted === true
			)
		);
		const next = { ...changes };
		if (Object.keys(legacy).length)
			next.appeals = { ...legacy, ...changes.appeals };
		if (Object.keys(next).length) allChanges[String(id)] = next;
		else delete allChanges[String(id)];
		const serialized = JSON.stringify(allChanges);
		localStorage.setItem(STORAGE_KEY, serialized);
		return allChanges;
	} catch {
		throw new Error(
			'Не удалось сохранить изменения. Проверьте доступ к localStorage.'
		);
	}
}

export function getCitizenRecord(citizen, allChanges = readCitizenChanges()) {
	const demo = getDemoCitizen(citizen);
	const changes = isCitizenPatch(allChanges?.[String(citizen.id)])
		? allChanges[String(citizen.id)]
		: {};
	return {
		...demo,
		...changes,
		city: normalizeCity(changes.city ?? demo.city),
		document: { ...demo.document, ...(changes.document || {}) },
		family: changes.family || demo.family,
		education: changes.education || demo.education,
		appeals: mergeAppeals(citizen.id, demo.appeals, changes.appeals),
	};
}

function mergeAppeals(id, scheduled, patches = {}) {
	const legacy = demoAppeals(id).filter((row) =>
		Object.hasOwn(patches, row.id)
	);
	const known = new Set([...scheduled, ...legacy].map((row) => row.id));
	const added = Object.entries(patches)
		.filter(
			([key, patch]) =>
				!known.has(key) &&
				key.startsWith('local-appeal-') &&
				appealFields.every((field) => typeof patch[field] === 'string')
		)
		.map(([id, patch]) => ({ ...patch, id }));
	return [...scheduled, ...legacy, ...added]
		.filter((row) => patches[row.id]?.deleted !== true)
		.map((row) => ({ ...row, ...patches[row.id] }));
}

const moscowDate = new Intl.DateTimeFormat('sv-SE', {
	timeZone: 'Europe/Moscow',
});

export function localDate(date = new Date()) {
	return moscowDate.format(date);
}

function changedFields(base, next) {
	return Object.fromEntries(
		Object.entries(next).filter(
			([key, value]) => JSON.stringify(base[key]) !== JSON.stringify(value)
		)
	);
}

export function buildCitizenChanges(citizen, draft, previous) {
	const base = getDemoCitizen(citizen);
	const { id, document, family, education, appeals, ...fields } = draft;
	const patch = changedFields(base, {
		...fields,
		city: normalizeCity(fields.city),
	});
	const documentPatch = changedFields(base.document, document);
	if (Object.keys(documentPatch).length) patch.document = documentPatch;
	if (JSON.stringify(base.family) !== JSON.stringify(family))
		patch.family = family;
	if (JSON.stringify(base.education) !== JSON.stringify(education))
		patch.education = education;
	const originals = new Map(
		[...base.appeals, ...demoAppeals(citizen.id)].map((row) => [row.id, row])
	);
	const appealPatch = Object.fromEntries(
		appeals
			.map((row) => {
				const fields = Object.fromEntries(
					appealFields
						.filter((key) => typeof row[key] === 'string')
						.map((key) => [key, row[key]])
				);
				const original = originals.get(row.id);
				const changes = original ? changedFields(original, fields) : fields;
				return [
					row.id,
					original && !base.appeals.some((item) => item.id === row.id)
						? { ...changes, deleted: false }
						: changes,
				];
			})
			.filter(([, value]) => Object.keys(value).length)
	);
	const retained = new Set(appeals.map((row) => row.id));
	previous?.appeals.forEach((row) => {
		if (!retained.has(row.id) && originals.has(row.id))
			appealPatch[row.id] = { deleted: true };
	});
	if (Object.keys(appealPatch).length) patch.appeals = appealPatch;
	return patch;
}

export function isOverdue(appeal, today = localDate()) {
	return appeal.status !== 'Закрыто' && appeal.dueAt < today;
}

export function validateCitizen(record, today = localDate()) {
	const errors = {};
	const currentYear = Number(today.slice(0, 4));
	if (!record.name.trim()) errors.name = 'Укажите ФИО.';
	if (!record.birthDate) errors.birthDate = 'Укажите дату рождения.';
	if (record.birthDate > today)
		errors.birthDate = 'Дата рождения не может быть будущей.';
	if (record.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(record.email))
		errors.email = 'Проверьте формат почты.';
	if (!record.citizenship.trim()) errors.citizenship = 'Укажите гражданство.';
	if (!normalizeCity(record.city)) errors.city = 'Укажите населенный пункт.';
	if (!record.registrationAddress.trim())
		errors.registrationAddress = 'Укажите адрес регистрации.';
	if (!record.sameAddress && !record.residenceAddress.trim())
		errors.residenceAddress = 'Укажите адрес проживания.';
	if (record.document.issuedAt && record.document.issuedAt > today)
		errors['document.issuedAt'] = 'Дата выдачи не может быть будущей.';
	record.family.forEach((row, index) => {
		if (!row.name.trim())
			errors[`family.${index}.name`] = 'Укажите имя родственника.';
		if (!row.relation) errors[`family.${index}.relation`] = 'Выберите родство.';
		if (row.birthDate && row.birthDate > today)
			errors[`family.${index}.birthDate`] = 'Дата не может быть будущей.';
	});
	record.education.forEach((row, index) => {
		if (!row.organization.trim())
			errors[`education.${index}.organization`] = 'Укажите организацию.';
		if (!row.current && !row.endYear)
			errors[`education.${index}.endYear`] =
				'Укажите год окончания или отметьте текущую запись.';
		if (
			row.startYear &&
			(!/^\d{4}$/.test(String(row.startYear)) ||
				Number(row.startYear) > currentYear)
		)
			errors[`education.${index}.startYear`] = 'Укажите корректный год.';
		if (
			row.endYear &&
			(!/^\d{4}$/.test(String(row.endYear)) ||
				Number(row.endYear) > currentYear)
		)
			errors[`education.${index}.endYear`] = 'Укажите корректный год.';
		if (
			row.startYear &&
			row.endYear &&
			Number(row.endYear) < Number(row.startYear)
		)
			errors[`education.${index}.endYear`] =
				'Год окончания не раньше года начала.';
	});
	record.appeals.forEach((appeal, index) => {
		if (!appeal.subject?.trim())
			errors[`appeals.${index}.subject`] = 'Укажите тему обращения.';
		if (!appeal.receivedAt)
			errors[`appeals.${index}.receivedAt`] = 'Укажите дату поступления.';
		if (!appeal.dueAt || appeal.dueAt < appeal.receivedAt)
			errors[`appeals.${index}.dueAt`] =
				'Укажите срок не раньше даты поступления.';
		if (appeal.status === 'Закрыто' && !appeal.result.trim())
			errors[`appeals.${index}.result`] =
				'Для закрытого обращения нужен результат.';
		if (appeal.receivedAt > today)
			errors[`appeals.${index}.receivedAt`] =
				'Дата поступления не может быть будущей.';
		if (appeal.closedAt && appeal.closedAt < appeal.receivedAt)
			errors[`appeals.${index}.closedAt`] =
				'Дата закрытия не может быть раньше даты поступления.';
	});
	return errors;
}
