import React, { useEffect, useMemo } from 'react';
import { Link, useOutletContext, useSearchParams } from 'react-router-dom';
import Pagination from '../components/Pagination.jsx';
import { normalizeCity } from '../logic/city.js';
import {
	buildRegistrySearch,
	getFilteredCitizens,
	getVisiblePage,
	paginateCitizens,
	readRegistryParams,
	PAGE_SIZE,
} from '../logic/registry.js';

export default function RegistryPage() {
	const { records, changes, loadState, setLoadState, setLoadAttempt } =
		useOutletContext();
	const [searchParams, setSearchParams] = useSearchParams();
	const searchString = searchParams.toString();
	const params = useMemo(
		() => readRegistryParams(`?${searchString}`),
		[searchString]
	);
	const citizens = useMemo(
		() =>
			records.map((record) => {
				const citizen = { ...record, ...changes[record.id], id: record.id };
				return { ...citizen, city: normalizeCity(citizen.city) };
			}),
		[records, changes]
	);
	const filteredCitizens = useMemo(
		() => getFilteredCitizens(citizens, params),
		[citizens, params]
	);
	const totalPages = Math.ceil(filteredCitizens.length / PAGE_SIZE);
	const page = getVisiblePage(params.page, totalPages);
	const visibleCitizens = paginateCitizens(filteredCitizens, page);
	const cities = useMemo(
		() =>
			[...new Set(citizens.map(({ city }) => city).filter(Boolean))].sort(
				(first, second) => first.localeCompare(second, 'ru')
			),
		[citizens]
	);

	useEffect(() => {
		if (loadState !== 'ready') return;
		const city = cities.includes(params.city) ? params.city : '';
		const search = buildRegistrySearch({ ...params, city, page });
		if (search !== (searchString ? `?${searchString}` : '')) {
			setSearchParams(new URLSearchParams(search.slice(1)), { replace: true });
		}
	}, [cities, loadState, page, params, searchString, setSearchParams]);

	function updateParams(changes, replace = false) {
		const search = buildRegistrySearch({ ...params, ...changes });
		setSearchParams(new URLSearchParams(search.slice(1)), { replace });
	}

	function handleSortChange(event) {
		const [sort, direction] = event.target.value.split('-');
		updateParams({ sort, direction, page: 1 });
	}

	const firstRecord = filteredCitizens.length ? (page - 1) * PAGE_SIZE + 1 : 0;
	const lastRecord = Math.min(page * PAGE_SIZE, filteredCitizens.length);
	const sortDirection = params.direction === 'asc' ? 'ascending' : 'descending';
	const returnQuery = encodeURIComponent(searchString);

	return (
		<main className="registry">
			<header className="page-heading">
				<h1>Картотека граждан</h1>
			</header>

			<div
				className="filter-bar"
				role="group"
				aria-label="Фильтры списка граждан"
			>
				<label className="field search-field">
					<span>Поиск по ФИО или ID</span>
					<input
						type="search"
						value={params.query}
						onChange={(event) =>
							updateParams({ query: event.target.value, page: 1 }, true)
						}
						autoComplete="off"
					/>
				</label>
				<label className="field city-field">
					<span>Населенный пункт</span>
					<select
						value={params.city}
						onChange={(event) =>
							updateParams({ city: event.target.value, page: 1 })
						}
					>
						<option value="">Все населенные пункты</option>
						{cities.map((city) => (
							<option value={city} key={city}>
								{city}
							</option>
						))}
					</select>
				</label>
				<label className="field">
					<span>Сортировка</span>
					<select
						value={`${params.sort}-${params.direction}`}
						onChange={handleSortChange}
					>
						<option value="id-asc">По номеру</option>
						<option value="id-desc">По убыванию номера</option>
						<option value="name-asc">По ФИО: А-Я</option>
						<option value="name-desc">По ФИО: Я-А</option>
					</select>
				</label>
				<button
					type="button"
					className="reset-button"
					onClick={() => setSearchParams(new URLSearchParams())}
					disabled={!searchString}
				>
					Сбросить
				</button>
			</div>

			<div className="table-panel">
				<div className="table-toolbar">
					<div>
						<h2>Список граждан</h2>
						{loadState === 'ready' && (
							<p className="result-count" role="status">
								Найдено{' '}
								<strong>
									{filteredCitizens.length.toLocaleString('ru-RU')}
								</strong>{' '}
								из {citizens.length.toLocaleString('ru-RU')}
							</p>
						)}
					</div>
					{loadState === 'ready' && filteredCitizens.length > 0 && (
						<span className="range-label">
							Записи {firstRecord}-{lastRecord} · до {PAGE_SIZE} на странице
						</span>
					)}
				</div>

				{loadState === 'loading' && (
					<div className="state-message" role="status" aria-live="polite">
						<span>Загружаем список граждан…</span>
					</div>
				)}
				{loadState === 'error' && (
					<div className="state-message error-message" role="alert">
						<strong>Список не загружен</strong>
						<button
							type="button"
							onClick={() => {
								setLoadState('loading');
								setLoadAttempt((attempt) => attempt + 1);
							}}
						>
							Повторить загрузку
						</button>
					</div>
				)}
				{loadState === 'ready' && filteredCitizens.length === 0 && (
					<div className="state-message empty-message" role="status">
						<strong>
							{citizens.length
								? 'По заданным условиям ничего не найдено'
								: 'В картотеке пока нет записей'}
						</strong>
						{citizens.length > 0 && (
							<button
								type="button"
								onClick={() => setSearchParams(new URLSearchParams())}
							>
								Сбросить фильтры
							</button>
						)}
					</div>
				)}
				{loadState === 'ready' && filteredCitizens.length > 0 && (
					<div className="table-scroll">
						<table role="table" aria-label="Список граждан">
							<thead role="rowgroup">
								<tr role="row">
									<th
										scope="col"
										role="columnheader"
										aria-sort={params.sort === 'id' ? sortDirection : undefined}
										className="number-column"
									>
										№
									</th>
									<th
										scope="col"
										role="columnheader"
										aria-sort={
											params.sort === 'name' ? sortDirection : undefined
										}
									>
										ФИО
									</th>
									<th scope="col">Населенный пункт</th>
									<th scope="col">Телефон</th>
									<th scope="col">Электронная почта</th>
								</tr>
							</thead>
							<tbody role="rowgroup">
								{visibleCitizens.map((citizen) => (
									<tr role="row" key={citizen.id}>
										<td role="cell" className="number-cell">
											<span aria-hidden="true" className="cell-label">
												№
											</span>
											{citizen.id}
										</td>
										<td role="cell" className="name-cell">
											<Link to={`/citizens/${citizen.id}?from=${returnQuery}`}>
												{citizen.name}
											</Link>
										</td>
										<td role="cell">
											<span aria-hidden="true" className="cell-label">
												Населенный пункт
											</span>
											{citizen.city}
										</td>
										<td role="cell">
											<span aria-hidden="true" className="cell-label">
												Телефон
											</span>
											{citizen.phone}
										</td>
										<td role="cell">
											<span aria-hidden="true" className="cell-label">
												Электронная почта
											</span>
											{citizen.email}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				)}

				{loadState === 'ready' && totalPages > 1 && (
					<Pagination
						page={page}
						totalPages={totalPages}
						onPageChange={(nextPage) => updateParams({ page: nextPage })}
					/>
				)}
			</div>
		</main>
	);
}
