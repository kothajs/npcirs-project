import React, { useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { ColumnPlot, OpenCategoryPlot } from '../components/DashboardPlots.jsx';
import { localDate } from '../logic/citizen.js';
import { summarize } from '../logic/dashboard.js';
import {
	AppealCharts,
	AppealRegistry,
} from '../components/DashboardAppeals.jsx';
import '../styles/dashboard.css';

export default function DashboardPage() {
	const { records, changes, loadState, setLoadAttempt } = useOutletContext();
	const [months, setMonths] = useState(6);
	const today = localDate();
	const summary = useMemo(
		() => summarize(records, changes, today, months),
		[records, changes, today, months]
	);

	if (loadState === 'loading')
		return (
			<main className="dashboard">
				<p className="state-message" role="status">
					Загружаем сводку...
				</p>
			</main>
		);
	if (loadState === 'error')
		return (
			<main className="dashboard">
				<div className="state-message error-message" role="alert">
					<strong>Сводка не загружена</strong>
					<button
						type="button"
						onClick={() => setLoadAttempt((attempt) => attempt + 1)}
					>
						Повторить загрузку
					</button>
				</div>
			</main>
		);

	const total = summary.appeals.length;

	return (
		<main className="dashboard">
			<header className="page-heading">
				<div>
					<p className="breadcrumb">Сводка</p>
					<h1>Сводка по гражданам и обращениям</h1>
				</div>
				<label className="period-control">
					<span>Период событий</span>
					<select
						value={months}
						onChange={(event) => setMonths(Number(event.target.value))}
					>
						<option value="3">3 месяца</option>
						<option value="6">6 месяцев</option>
						<option value="12">12 месяцев</option>
					</select>
				</label>
			</header>
			<h2>Обзор</h2>
			<p className="chart-description">
				Закрытые обращения учитываются по дате закрытия, даже если поступили раньше выбранного периода. Открытые 
        и просроченные показываются по состоянию на сегодня среди обращений,
				поступивших за выбранный период.
			</p>
			<section className="metric-grid" aria-label="Основные показатели">
				<div className="metric">
					<span>Поступило за период</span>
					<strong>{total}</strong>
				</div>
				<div className="metric">
					<span>Закрыто за период</span>
					<strong>{summary.closed}</strong>
				</div>
				<div className="metric">
					<span>Открыто из поступивших</span>
					<strong>{summary.periodOpen}</strong>
				</div>
				<div className="metric">
					<span>Просрочено из поступивших</span>
					<strong>{summary.periodOverdue}</strong>
				</div>
			</section>
			<AppealCharts
				key={months}
				hours={summary.hours}
				categories={summary.periodCategories}
				total={total}
			/>
			<div className="dashboard-grid">
				<ColumnPlot
					key={months}
					monthly
					rows={summary.trend.map((row) => ({ ...row, name: row.month }))}
				/>
				<OpenCategoryPlot key={`open-${months}`} rows={summary.categories} />
				<ColumnPlot rows={summary.citizens ? summary.cities : []} />
			</div>
			<section aria-labelledby="appeal-register-heading">
				<h2 id="appeal-register-heading">Реестр обращений</h2>
				<p className="chart-description">
					В реестре показаны обращения, поступившие за выбранный период.
				</p>
				<AppealRegistry key={months} rows={summary.appeals} />
			</section>
		</main>
	);
}
