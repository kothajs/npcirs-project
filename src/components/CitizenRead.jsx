import React from 'react';
import { isOverdue } from '../logic/citizen.js';

export function Section({ title, children }) {
	return (
		<section className="detail-section">
			<h2>{title}</h2>
			{children}
		</section>
	);
}

const yesNo = (value) => (value ? 'Да' : 'Нет');

export function Values({ entries }) {
	return (
		<dl className="citizen-values">
			{entries.map(([label, value, wide]) => (
				<div key={label} className={wide ? 'value-wide' : undefined}>
					<dt>{label}</dt>
					<dd>
						{String(value ?? '').trim() ? (
							value
						) : (
							<span className="missing-value">Не указано</span>
						)}
					</dd>
				</div>
			))}
		</dl>
	);
}

export default function CitizenRead({ record }) {
	const { document: doc } = record;
	return (
		<>
			<Section title="Основные сведения">
				<Values
					entries={[
						['ФИО', record.name],
						['Дата рождения', record.birthDate],
						['Пол', record.gender],
						['Гражданство', record.citizenship],
						['Примечание', record.note, true],
					]}
				/>
			</Section>
			<Section title="Контакты и адреса">
				<Values
					entries={[
						['Телефон', record.phone],
						['Электронная почта', record.email],
						['Населенный пункт', record.city],
						['Адрес регистрации', record.registrationAddress],
						[
							'Адрес проживания',
							record.sameAddress
								? 'Совпадает с адресом регистрации'
								: record.residenceAddress,
							true,
						],
						['Контактное лицо', record.contactPerson],
						['Телефон контактного лица', record.contactPhone],
					]}
				/>
			</Section>
			<Section title="Документы">
				<Values
					entries={[
						['Тип документа', doc.type],
						['Документ подтвержден', yesNo(doc.confirmed)],
						['Серия', doc.series],
						['Номер', doc.number],
						['Дата выдачи', doc.issuedAt],
						['Кем выдан', doc.issuedBy],
						['Примечание', doc.note, true],
					]}
				/>
			</Section>
			<Section title="Семья">
				{!record.family.length && <p className="missing-value">Нет записей</p>}
				{record.family.map((row, index) => (
					<article className="citizen-record" key={row.id}>
						<h3>{row.name || `Запись ${index + 1}`}</h3>
						<Values
							entries={[
								['Степень родства', row.relation],
								['Дата рождения', row.birthDate],
								['Телефон', row.phone],
								['Совместное проживание', yesNo(row.cohabits)],
								['Примечание', row.note, true],
							]}
						/>
					</article>
				))}
			</Section>
			<Section title="Образование и занятость">
				{!record.education.length && (
					<p className="missing-value">Нет записей</p>
				)}
				{record.education.map((row) => (
					<article className="citizen-record" key={row.id}>
						<h3>{row.organization || row.type}</h3>
						<Values
							entries={[
								['Вид записи', row.type],
								['Специальность или должность', row.position],
								['Год начала', row.startYear],
								['Год окончания', row.endYear],
								['Текущая запись', yesNo(row.current)],
								['Примечание', row.note, true],
							]}
						/>
					</article>
				))}
			</Section>
			<Section title="Обращения">
				{!record.appeals.length && (
					<p className="missing-value">Нет обращений</p>
				)}
				{record.appeals.map((row) => (
					<article className="citizen-record" key={row.id}>
						<h3>{row.subject || row.number}</h3>
						<Values
							entries={[
								['Номер', row.number],
								['Статус', row.status],
								['Дата поступления', row.receivedAt],
								[
									'Срок',
									isOverdue(row) ? `${row.dueAt} (просрочено)` : row.dueAt,
								],
								['Дата закрытия', row.closedAt],
								['Категория', row.category],
								['Канал', row.channel],
								['Исполнитель', row.assignee],
								['Описание', row.description, true],
								['Результат', row.result, true],
							]}
						/>
					</article>
				))}
			</Section>
		</>
	);
}
