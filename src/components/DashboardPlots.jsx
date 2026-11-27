import React, { useRef } from 'react';
import { ChartTip, useHighlight } from './DashboardAppeals.jsx';

const share = (value) =>
	`${value.toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`;

function scale(values) {
	const step = Math.max(1, Math.ceil(Math.max(1, ...values) / 20) * 5);
	return [0, step, step * 2, step * 3, step * 4];
}

function PlotTip({ selection, plot, children }) {
	return (
		<ChartTip
			selection={selection}
			anchor={() => {
				const box = plot.current
					?.querySelector('[data-active="true"]')
					?.getBoundingClientRect();
				return (
					box && { x: box.left + box.width / 2, top: box.top, bottom: box.top }
				);
			}}
		>
			{children}
		</ChartTip>
	);
}

function Values({ title, rows, columns }) {
	return (
		<details className="chart-values plot-values">
			<summary>Таблица значений</summary>
			<table aria-label={title}>
				<thead>
					<tr>
						{columns.map(([label]) => (
							<th key={label} scope="col">
								{label}
							</th>
						))}
					</tr>
				</thead>
				<tbody>
					{rows.map((row) => (
						<tr key={row.name}>
							<th scope="row">{row.name}</th>
							{columns.slice(1).map(([label, value]) => (
								<td key={label}>{value(row)}</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</details>
	);
}

export function OpenCategoryPlot({ rows }) {
	const selection = useHighlight();
	const plot = useRef(null);
	const title = 'Открытые обращения по категориям';
	const sorted = [...rows].sort(
		(a, b) => b.count - a.count || a.name.localeCompare(b.name, 'ru')
	);
	const ticks = scale(sorted.map(({ count }) => count));
	const active = sorted.find(({ name }) => name === selection.active);
	return (
		<section className="chart-panel">
			<h2>{title}</h2>
			<p className="chart-description">
				Открытые на сегодня из поступивших за выбранный период
			</p>
			{sorted.some(({ count }) => count > 0) ? (
				<>
					<div className="dot-plot" ref={plot} role="group" aria-label={title}>
						{sorted.map(({ name, count }) => (
							<button
								type="button"
								key={name}
								className="dot-row"
								{...selection.props(name)}
								aria-label={`${name}: ${count}`}
								aria-pressed={selection.pinned === name}
								data-active={selection.active === name}
							>
								<span>{name}</span>
								<span className="dot-track" aria-hidden="true">
									<i style={{ left: `${(count / ticks[4]) * 100}%` }} />
								</span>
								<strong>{count}</strong>
							</button>
						))}
						<div className="dot-row dot-axis" aria-hidden="true">
							<span />
							<span>
								{ticks.map((tick) => (
									<span key={tick}>{tick}</span>
								))}
							</span>
						</div>
					</div>
					{active && (
						<PlotTip selection={selection} plot={plot}>
							<span>{active.name}</span>
							<strong>{active.count}</strong>
						</PlotTip>
					)}
				</>
			) : (
				<p className="chart-empty">
					Из поступивших за период нет открытых обращений
				</p>
			)}
		</section>
	);
}

export function ColumnPlot({ rows, monthly = false }) {
	const selection = useHighlight();
	const plot = useRef(null);
	const title = monthly
		? 'Поступило и закрыто по месяцам'
		: 'Граждане по населенным пунктам';
	const active = rows.find(({ name }) => name === selection.active);
	const values = (row) => (monthly ? [row.received, row.closed] : [row.count]);
	const ticks = scale(rows.flatMap(values));
	const describe = (row) =>
		monthly
			? `Поступило: ${row.received} · закрыто: ${row.closed}`
			: `${row.count} · ${share(row.percent)}`;
	return (
		<section
			className={`chart-panel ${monthly ? 'monthly-panel' : 'city-panel'}`}
		>
			<h2>{title}</h2>
			{monthly && (
				<p className="column-legend">
					<span>Поступило</span>
					<span>Закрыто</span>
				</p>
			)}
			{rows.length ? (
				<>
					<div
						className="column-plot"
						ref={plot}
						role="group"
						aria-label={title}
						style={{ '--column-count': rows.length }}
					>
						<div className="column-grid" aria-hidden="true">
							{ticks.map((tick, index) => (
								<span key={tick} style={{ bottom: `${index * 25}%` }}>
									<b>{tick}</b>
								</span>
							))}
						</div>
						{rows.map((row) => (
							<button
								type="button"
								key={row.name}
								{...selection.props(row.name)}
								className="column-target"
								data-remainder={row.name === 'Другие'}
								data-active={selection.active === row.name}
								aria-pressed={selection.pinned === row.name}
								aria-label={`${row.name}: ${describe(row)}`}
							>
								{values(row).map((value, index) => (
									<span
										key={index}
										className="plot-column"
										style={{ height: `${(value / ticks[4]) * 100}%` }}
										aria-hidden="true"
									>
										{!monthly && <strong>{value}</strong>}
									</span>
								))}
								<span className="column-label" aria-hidden="true">
									{row.name === 'Санкт-Петербург' ? (
										<>
											Санкт-
											<wbr />
											Петербург
										</>
									) : (
										row.name
									)}
								</span>
							</button>
						))}
					</div>
					{active && (
						<PlotTip selection={selection} plot={plot}>
							<span>{active.name}</span>
							<strong>{describe(active)}</strong>
						</PlotTip>
					)}
					{monthly && (
						<Values
							title={title}
							rows={rows}
							columns={[
								['Месяц'],
								['Поступило', (row) => row.received],
								['Закрыто', (row) => row.closed],
							]}
						/>
					)}
				</>
			) : (
				<p className="chart-empty">
					{monthly
						? 'За выбранный период нет поступлений и закрытий'
						: 'В картотеке нет граждан'}
				</p>
			)}
		</section>
	);
}
