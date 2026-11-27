import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import Pagination from './Pagination.jsx';
import { APPEAL_CATEGORIES } from '../logic/citizen.js';

const APPEAL_PAGE_SIZE = 10;

export function useHighlight() {
	const pointer = useRef(null);
	const reposition = useRef(null);
	function move(event) {
		if (event.pointerType !== 'mouse') return;
		pointer.current = {
			x: event.clientX,
			top: event.clientY,
			bottom: event.clientY,
		};
		reposition.current?.();
	}
	const [hover, setHover] = useState(null);
	const [focus, setFocus] = useState(null);
	const [pinned, setPinned] = useState(null);
	useEffect(() => {
		function reset(event) {
			if (event.key !== 'Escape') return;
			pointer.current = null;
			setPinned(null);
			setHover(null);
			setFocus(null);
		}
		window.addEventListener('keydown', reset);
		return () => window.removeEventListener('keydown', reset);
	}, []);
	return {
		active: hover ?? focus ?? pinned,
		pinned,
		pointer,
		reposition,
		props: (name) => ({
			onPointerEnter: (event) => {
				if (event.pointerType === 'mouse') {
					move(event);
					setHover(name);
				}
			},
			onPointerMove: move,
			onPointerLeave: () => {
				pointer.current = null;
				setHover(null);
			},
			onFocus: () => setFocus(name),
			onBlur: () => setFocus(null),
			onClick: () => {
				pointer.current = null;
				setPinned((value) => (value === name ? null : name));
				setHover(null);
				setFocus(null);
			},
		}),
	};
}

export function ChartTip({ anchor, selection, children }) {
	const tip = useRef(null);
	useLayoutEffect(() => {
		const node = tip.current;
		function place() {
			const point = selection?.pointer.current ?? anchor();
			if (!point) {
				node.style.visibility = 'hidden';
				return;
			}
			const { width, height } = node.getBoundingClientRect();
			const w = document.documentElement.clientWidth;
			const h = window.innerHeight;
			node.style.visibility =
				point.x < 0 || point.x > w || point.top > h || point.bottom < 0
					? 'hidden'
					: 'visible';
			const right = point.x + 14;
			const below = point.bottom + 14;
			node.style.left = `${Math.max(8, Math.min(w - width - 8, right + width <= w - 8 ? right : point.x - width - 14))}px`;
			node.style.top = `${Math.max(8, Math.min(h - height - 8, below + height <= h - 8 ? below : point.top - height - 14))}px`;
		}
		if (selection) selection.reposition.current = place;
		place();
		window.addEventListener('resize', place);
		window.addEventListener('scroll', place, true);
		return () => {
			if (selection) selection.reposition.current = null;
			window.removeEventListener('resize', place);
			window.removeEventListener('scroll', place, true);
		};
	}, [anchor, selection]);
	return createPortal(
		<div
			ref={tip}
			className="chart-tooltip chart-tooltip-floating"
			aria-hidden="true"
		>
			{children}
		</div>,
		document.body
	);
}

function HourChart({ hours, total }) {
	const plot = useRef(null);
	const selection = useHighlight();
	const known = hours.reduce((sum, row) => sum + row.count, 0);
	const peak = Math.max(1, ...hours.map(({ count }) => count));
	const step = Math.max(1, Math.ceil(peak / 25) * 5);
	const max = Math.ceil(peak / step) * step;
	const active = hours.find(({ name }) => name === selection.active);
	return (
		<section className="chart-panel">
			<h3>Обращения по часам</h3>
			<p className="chart-description">Час подачи, время Москвы</p>
			{known > 0 ? (
				<>
					<div
						ref={plot}
						className="hour-plot"
						role="group"
						aria-label="Количество обращений по часам"
					>
						<div className="hour-grid" aria-hidden="true">
							{Array.from({ length: max / step + 1 }, (_, i) => (
								<span
									key={i}
									style={{ bottom: `${((i * step) / max) * 100}%` }}
								>
									<b>{i * step}</b>
								</span>
							))}
						</div>
						{hours.map(({ name, count }) => (
							<button
								key={name}
								type="button"
								{...selection.props(name)}
								aria-label={`${name}: ${count}`}
								aria-pressed={selection.pinned === name}
								data-active={selection.active === name}
							>
								<span
									className="hour-fill"
									style={{ height: `${(count / max) * 100}%` }}
									aria-hidden="true"
								>
									{count > 0 && <span className="hour-value">{count}</span>}
								</span>
								<span className="hour-label" aria-hidden="true">
									{name}
								</span>
							</button>
						))}
					</div>
					{active && (
						<ChartTip
							selection={selection}
							anchor={() => {
								const box = plot.current
									?.querySelector('[data-active="true"] .hour-fill')
									?.getBoundingClientRect();
								return box && { x: box.right, top: box.top, bottom: box.top };
							}}
						>
							<i style={{ background: '#64a8ff' }} />
							<span>{active.name}</span>
							<strong>{active.count}</strong>
						</ChartTip>
					)}
				</>
			) : (
				<p className="chart-empty">
					{total ? 'Время подачи не указано' : 'За период нет обращений'}
				</p>
			)}
			{total > known && (
				<p className="chart-description">
					Не учтено без времени подачи: {total - known}
				</p>
			)}
		</section>
	);
}

export const categoryColors = [
	'#73bf69',
	'#edb94c',
	'#5794f2',
	'#ff9830',
	'#f2495c',
	'#ba83e1',
	'#56c8c8',
	'#d98bac',
	'#a39a69',
	'#858bff',
];
const formatShare = (value) =>
	value.toLocaleString('ru-RU', { maximumFractionDigits: 1 }) + '%';

function CategoryChart({ categories, total }) {
	const ring = useRef(null);
	const selection = useHighlight();
	let offset = 0;
	const slices = categories.map(({ name, count }) => {
		const share = (count / total) * 100;
		const slice = {
			name,
			count,
			share,
			offset,
			color: categoryColors[APPEAL_CATEGORIES.indexOf(name)] ?? '#adb5c0',
		};
		offset += share;
		return slice;
	});
	const active = slices.find(({ name }) => name === selection.active);
	return (
		<section className="chart-panel">
			<h3>Обращения по категориям</h3>
			{total ? (
				<>
					<div className="category-chart">
						<svg ref={ring} viewBox="0 0 126 126" aria-hidden="true">
							{slices
								.filter(({ count }) => count > 0)
								.map(({ name, share, offset, color }) => {
									const geometry = {
										cx: 63,
										cy: 63,
										r: 46,
										fill: 'none',
										pathLength: 100,
										strokeWidth: 22,
										strokeDasharray:
											share >= 100 ? undefined : `${share} ${100 - share}`,
										strokeDashoffset: -offset,
										transform: 'rotate(-90 63 63)',
									};
									return (
										<g key={name}>
											<circle
												{...geometry}
												className="category-sector"
												stroke={color}
												data-active={active?.name === name}
												opacity={active && active.name !== name ? 0.32 : 1}
											/>
											<circle
												{...geometry}
												{...selection.props(name)}
												className="category-hit"
												stroke="transparent"
											/>
										</g>
									);
								})}
						</svg>
						<ul
							className="category-legend"
							tabIndex={0}
							aria-label="Категории, количество и доля"
						>
							<li className="legend-heading" aria-hidden="true">
								<span>Категория</span>
								<span>Всего</span>
							</li>
							{slices.map(({ name, count, share, color }) => (
								<li key={name}>
									<button
										type="button"
										{...selection.props(name)}
										aria-pressed={selection.pinned === name}
										data-active={selection.active === name}
									>
										<span
											className="legend-swatch"
											style={{ backgroundColor: color }}
											aria-hidden="true"
										/>
										<span>{name}</span>
										<strong>
											{count} · {formatShare(share)}
										</strong>
									</button>
								</li>
							))}
						</ul>
					</div>
					{active && (
						<ChartTip
							selection={selection}
							anchor={() => {
								const matrix = ring.current?.getScreenCTM();
								if (!matrix) return null;
								const angle =
									((active.offset + active.share / 2) * Math.PI) / 50;
								const point = new DOMPoint(
									63 + 61.5 * Math.sin(angle),
									63 - 61.5 * Math.cos(angle)
								).matrixTransform(matrix);
								return { x: point.x, top: point.y, bottom: point.y };
							}}
						>
							<i style={{ background: active.color }} />
							<span>{active.name}</span>
							<strong>
								{active.count} · {formatShare(active.share)}
							</strong>
						</ChartTip>
					)}
				</>
			) : (
				<p className="chart-empty">За период нет обращений</p>
			)}
		</section>
	);
}

export function AppealCharts({ hours, categories, total }) {
	return (
		<section className="appeal-charts">
			<h2>Обращения</h2>
			<div className="dashboard-grid">
				<HourChart hours={hours} total={total} />
				<CategoryChart categories={categories} total={total} />
			</div>
		</section>
	);
}

export function DistributionBars({ title, note, rows, empty }) {
	const selection = useHighlight();
	const max = Math.max(1, ...rows.map(({ count }) => count));
	return (
		<section className="chart-panel">
			<h2>{title}</h2>
			{note && <p className="chart-description">{note}</p>}
			{rows.length ? (
				<ul className="bar-list" aria-label={title}>
					{rows.map(({ name, count, percent }) => {
						const value =
							percent === undefined
								? count
								: `${count} · ${formatShare(percent)}`;
						return (
							<li key={name}>
								<button
									type="button"
									className="distribution-button"
									{...selection.props(name)}
									aria-pressed={selection.pinned === name}
									data-active={selection.active === name}
								>
									<span className="bar-label">
										<span>{name}</span>
										<strong>{value}</strong>
									</span>
									<span className="bar-track" aria-hidden="true">
										<span
											className="bar-fill"
											style={{ width: `${percent ?? (count / max) * 100}%` }}
										/>
									</span>
									{selection.active === name && (
										<span className="distribution-tip" aria-hidden="true">
											{name}: {value}
										</span>
									)}
								</button>
							</li>
						);
					})}
				</ul>
			) : (
				<p className="chart-empty">{empty}</p>
			)}
			{!!rows.length && (
				<details className="chart-values">
					<summary>Таблица значений</summary>
					<table aria-label={title}>
						<thead>
							<tr>
								<th scope="col">Название</th>
								<th scope="col">Количество</th>
								{rows[0].percent !== undefined && <th scope="col">Доля</th>}
							</tr>
						</thead>
						<tbody>
							{rows.map(({ name, count, percent }) => (
								<tr key={name}>
									<th scope="row">{name}</th>
									<td>{count}</td>
									{percent !== undefined && <td>{formatShare(percent)}</td>}
								</tr>
							))}
						</tbody>
					</table>
				</details>
			)}
		</section>
	);
}

export function AppealRegistry({ rows }) {
	const [query, setQuery] = useState('');
	const [status, setStatus] = useState('');
	const [page, setPage] = useState(1);
	const term = query.trim().toLocaleLowerCase('ru');
	const statuses = [
		...new Set(rows.map((row) => row.status).filter(Boolean)),
	].sort((a, b) => a.localeCompare(b, 'ru'));
	const filtered = rows.filter(
		(row) =>
			(!status || status === row.status) &&
			[row.number, row.citizenName, row.category].some((value) =>
				String(value ?? '')
					.toLocaleLowerCase('ru')
					.includes(term)
			)
	);
	const pages = Math.ceil(filtered.length / APPEAL_PAGE_SIZE);
	const visiblePage = Math.min(page, Math.max(1, pages));
	return (
		<section id="appeal-register" className="table-panel appeal-registry">
			<header className="table-toolbar">
				<div>
					<h3>Последние обращения</h3>
				</div>
			</header>
			<div className="filter-bar">
				<label className="field search-field">
					<span>Поиск обращений</span>
					<input
						type="search"
						placeholder="Номер, гражданин, категория…"
						value={query}
						onChange={(event) => {
							setQuery(event.target.value);
							setPage(1);
						}}
					/>
				</label>
				<label className="field">
					<span>Статус</span>
					<select
						value={status}
						onChange={(event) => {
							setStatus(event.target.value);
							setPage(1);
						}}
					>
						<option value="">Все статусы</option>
						{statuses.map((value) => (
							<option key={value}>{value}</option>
						))}
					</select>
				</label>
				<p className="result-count" role="status">
					Найдено: {filtered.length} из {rows.length}
				</p>
			</div>
			{filtered.length ? (
				<div
					className="table-scroll"
					tabIndex={0}
					role="region"
					aria-label="Таблица обращений с прокруткой"
				>
					<table aria-label="Обращения за период">
						<thead>
							<tr>
								<th scope="col">Номер</th>
								<th scope="col">Гражданин</th>
								<th scope="col">Категория</th>
								<th scope="col">Статус</th>
								<th scope="col" aria-sort="descending">
									Подано
								</th>
							</tr>
						</thead>
						<tbody>
							{filtered
								.slice(
									(visiblePage - 1) * APPEAL_PAGE_SIZE,
									visiblePage * APPEAL_PAGE_SIZE
								)
								.map((row) => (
									<tr key={`${row.citizenId}:${row.id}`}>
										<td>{row.number || 'Не указан'}</td>
										<td>
											<Link to={`/citizens/${row.citizenId}`}>
												{row.citizenName || 'Карточка гражданина'}
											</Link>
										</td>
										<td>{row.category || 'Не указана'}</td>
										<td data-status={row.status}>
											{row.status || 'Не указан'}
										</td>
										<td>
											{row.receivedAt}
											{row.receivedTime ? ` ${row.receivedTime}` : ''}
										</td>
									</tr>
								))}
						</tbody>
					</table>
				</div>
			) : (
				<p className="chart-empty" role="status">
					{rows.length
						? 'По заданным фильтрам ничего не найдено'
						: 'За период нет обращений'}
				</p>
			)}
			{pages > 1 && (
				<Pagination
					page={visiblePage}
					totalPages={pages}
					onPageChange={setPage}
					label="Страницы реестра обращений"
				/>
			)}
		</section>
	);
}
