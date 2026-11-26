import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useOutletContext } from 'react-router-dom';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { localDate } from '../logic/citizen.js';
import { APPEAL_CATEGORIES, summarize } from '../logic/dashboard.js';

const categoryColors = ['#1769aa', '#a44b08', '#287a55', '#7446a8', '#ad2861', '#07808b', '#725b16', '#4b61ad', '#aa522d', '#466d38'];

const tooltipProps = {
  contentStyle: { border: '1px solid #cbd5df', borderRadius: 4, backgroundColor: '#ffffff', color: '#182230', fontSize: 12 },
  labelStyle: { color: '#344255', fontWeight: 700, marginBottom: 5 },
  formatter: (value, name) => [Number(value).toLocaleString('ru-RU'), name],
};

export default function DashboardPage() {
  const { records, changes, loadState, setLoadAttempt } = useOutletContext();
  const [months, setMonths] = useState(6);
  const summary = useMemo(
    () => summarize(records, changes, localDate(), months),
    [records, changes, months],
  );

  const receivedTotals = useMemo(
    () => Object.fromEntries(APPEAL_CATEGORIES.map((category) => [
      category,
      summary.receivedByCategory.reduce((total, row) => total + row[category], 0),
    ])),
    [summary.receivedByCategory],
  );
  const topCategories = useMemo(
    () => [...APPEAL_CATEGORIES]
      .sort((first, second) => receivedTotals[second] - receivedTotals[first] || first.localeCompare(second, 'ru'))
      .slice(0, 3),
    [receivedTotals],
  );
  const [selection, setSelection] = useState(null);
  const visibleCategories = selection ?? topCategories;
  const [categoriesOpen, setCategoriesOpen] = useState(false);
  const categoryFilter = useRef(null);
  const categoryButton = useRef(null);

  useEffect(() => {
    if (!categoriesOpen) return;

    function closeOnOutsideClick(event) {
      if (!categoryFilter.current?.contains(event.target)) setCategoriesOpen(false);
    }

    function closeOnEscape(event) {
      if (event.key !== 'Escape') return;
      setCategoriesOpen(false);
      categoryButton.current?.focus();
    }

    document.addEventListener('click', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('click', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [categoriesOpen]);

  if (loadState === 'loading') {
    return (
      <main className="dashboard">
        <p className="state-message" role="status">Загружаем сводку...</p>
      </main>
    );
  }

  if (loadState === 'error') {
    return (
      <main className="dashboard">
        <div className="state-message error-message" role="alert">
          <strong>Сводка не загружена</strong>
          <button type="button" onClick={() => setLoadAttempt((attempt) => attempt + 1)}>
            Повторить загрузку
          </button>
        </div>
      </main>
    );
  }

  const hasEvents = summary.trend.some(({ received, closed }) => received > 0 || closed > 0);
  const toggleCategory = (category) => {
    setSelection(visibleCategories.includes(category)
      ? visibleCategories.filter((item) => item !== category)
      : [...visibleCategories, category]);
  };
  const currentCharts = [
    {
      title: 'Открытые обращения по категориям',
      note: 'Не зависит от выбранного периода.',
      rows: summary.categories,
      empty: 'Нет открытых обращений',
    },
    {
      title: 'Граждане по населенным пунктам',
      rows: summary.cities,
      empty: 'В картотеке нет граждан',
    },
  ];
  return (
    <main className="dashboard">
      <header className="page-heading">
        <div>
          <p className="breadcrumb">Сводка</p>
          <h1>Сводка по гражданам и обращениям</h1>
        </div>
        <label className="period-control">
          <span>Период событий</span>
          <select value={months} onChange={(event) => {
            setMonths(Number(event.target.value));
            setSelection(null);
          }}>
            <option value="3">3 месяца</option>
            <option value="6">6 месяцев</option>
            <option value="12">12 месяцев</option>
          </select>
        </label>
      </header>
      <section className="metric-grid" aria-label="Основные показатели">
        <Link className="metric metric-link" to="/citizens">
          <span>Всего граждан</span>
          <strong>{summary.citizens.toLocaleString('ru-RU')}</strong>
        </Link>
        <div className="metric">
          <span>Открытые обращения</span><strong>{summary.open}</strong>
        </div>
        <div className="metric">
          <span>Просроченные открытые</span><strong>{summary.overdue}</strong>
        </div>
        <div className="metric">
          <span>Закрыто за период</span><strong>{summary.closed}</strong>
        </div>
      </section>
      <div className="dashboard-grid">
        <div className="chart-pair">
          <section className="chart-panel">
            <header>
              <h2>Поступило и закрыто по месяцам</h2>
            </header>
            {hasEvents ? (
                <div className="chart-wrap">
                  <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 280, height: 310 }}>
                    <BarChart data={summary.trend} margin={{ top: 8, right: 12, bottom: 8, left: 0 }} accessibilityLayer>
                      <CartesianGrid stroke="#e3e8ee" strokeDasharray="3 5" vertical={false} />
                      <XAxis dataKey="month" tick={{ fill: '#536174', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#bdc7d2' }} tickMargin={9} />
                      <YAxis allowDecimals={false} width={42} tick={{ fill: '#536174', fontSize: 12 }} tickLine={false} axisLine={false} tickMargin={8} />
                      <Tooltip {...tooltipProps} cursor={{ fill: '#e9f3fb', fillOpacity: 0.65 }} />
                      <Legend verticalAlign="top" align="right" height={32} iconType="square" wrapperStyle={{ fontSize: 12, color: '#344255' }} />
                      <Bar dataKey="received" name="Поступило" fill="#1769aa" isAnimationActive={false} />
                      <Bar dataKey="closed" name="Закрыто" fill="#8a4b08" isAnimationActive={false} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
            ) : <div className="chart-empty" role="status">За выбранный период нет поступлений и закрытий</div>}
            {hasEvents && (
              <details className="chart-values">
                <summary>Значения по месяцам</summary>
                <ul>{summary.trend.map(({ month, received, closed }) => <li key={month} data-month={month} data-received={received} data-closed={closed}>{month}: поступило {received}, закрыто {closed}</li>)}</ul>
              </details>
            )}
          </section>
          <section className="chart-panel category-trend-panel">
            <header>
              <h2>Поступления по категориям</h2>
            </header>
            {visibleCategories.length === 0 ? (
              <div className="chart-empty" role="status">Выберите категории для отображения</div>
            ) : (
              <div className="chart-wrap">
                <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 280, height: 310 }}>
                  <LineChart data={summary.receivedByCategory} margin={{ top: 8, right: 12, bottom: 8, left: 0 }} accessibilityLayer>
                    <CartesianGrid stroke="#e3e8ee" strokeDasharray="3 5" vertical={false} />
                    <XAxis dataKey="month" tick={{ fill: '#536174', fontSize: 12 }} tickLine={false} axisLine={{ stroke: '#bdc7d2' }} tickMargin={9} />
                    <YAxis allowDecimals={false} width={42} tick={{ fill: '#536174', fontSize: 12 }} tickLine={false} axisLine={false} tickMargin={8} />
                    <Tooltip {...tooltipProps} />
                    {APPEAL_CATEGORIES.map((category, index) => (
                      <Line key={category} dataKey={category} name={category} stroke={categoryColors[index]}
                        strokeWidth={2} dot={{ r: 2 }} isAnimationActive={false} hide={!visibleCategories.includes(category)} />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
            )}
            <div>
              <div className="category-filter" ref={categoryFilter}>
                <button
                  className="secondary-button"
                  type="button"
                  ref={categoryButton}
                  aria-expanded={categoriesOpen}
                  aria-controls="category-options"
                  onClick={() => setCategoriesOpen((open) => !open)}
                >
                  Категории: {visibleCategories.length} из {APPEAL_CATEGORIES.length}
                </button>
                <div className="category-options" id="category-options" role="group" aria-label="Линии на графике" hidden={!categoriesOpen}>
                  {APPEAL_CATEGORIES.map((category, index) => (
                    <label className="category-option" key={category}>
                      <input
                        type="checkbox"
                        checked={visibleCategories.includes(category)}
                        onChange={() => toggleCategory(category)}
                      />
                      <span className="category-swatch" aria-hidden="true" style={{ backgroundColor: categoryColors[index] }} />
                      <span>{category}</span>
                    </label>
                  ))}
                </div>
              </div>
              <details className="chart-values">
                <summary>Таблица значений по всем категориям</summary>
                <div className="category-table-wrap" tabIndex={0} role="region" aria-label="Таблица с прокруткой">
                  <table className="category-table" aria-label="Поступления по категориям и месяцам">
                    <thead><tr>
                      <th scope="col">Месяц</th>
                      {APPEAL_CATEGORIES.map((category) => <th scope="col" key={category}>{category}</th>)}
                      <th scope="col">Всего</th>
                    </tr></thead>
                    <tbody>{summary.receivedByCategory.map(({ month, total, ...values }) => (
                      <tr key={month}>
                        <th scope="row">{month}</th>
                        {APPEAL_CATEGORIES.map((category) => <td key={category}>{values[category]}</td>)}
                        <td>{total}</td>
                      </tr>
                    ))}</tbody>
                  </table>
                </div>
              </details>
            </div>
          </section>
        </div>
        {currentCharts.map(({ title, note, rows, empty }) => {
          const maxCount = Math.max(0, ...rows.map(({ count }) => count));
          return (
            <section className="chart-panel" key={title}>
              <h2>{title}</h2>
              {note && <p className="chart-description">{note}</p>}
              {rows.length ? (
                <ul className="bar-list" aria-label={title}>
                  {rows.map(({ name, count, percent }, index) => (
                    <li key={index}>
                      <div className="bar-label">
                        <span>{name}</span>
                        <strong>{count}{percent !== undefined && ` · ${percent.toLocaleString('ru-RU', { maximumFractionDigits: 1 })}%`}</strong>
                      </div>
                      <div className="bar-track" aria-hidden="true">
                        <div className="bar-fill" style={{ width: `${percent ?? (maxCount ? count / maxCount * 100 : 0)}%` }} />
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="chart-empty" role="status">{empty}</div>
              )}
            </section>
          );
        })}
      </div>
    </main>
  );
}
