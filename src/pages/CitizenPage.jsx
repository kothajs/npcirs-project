import React, { cloneElement, useEffect, useId, useRef, useState } from 'react';
import {
	Link,
	useBlocker,
	useOutletContext,
	useParams,
	useSearchParams,
} from 'react-router-dom';
import CitizenRead from '../components/CitizenRead.jsx';
import {
	appealStatuses,
	appealChannels,
	APPEAL_CATEGORIES,
	buildCitizenChanges,
	getCitizenRecord,
	localDate,
	validateCitizen,
} from '../logic/citizen.js';

const copy = (value) => JSON.parse(JSON.stringify(value));

let rowIdCounter = 0;

function createRowId(section) {
	if (globalThis.crypto?.randomUUID)
		return `${section}-${globalThis.crypto.randomUUID()}`;
	rowIdCounter += 1;
	return `${section}-${Date.now()}-${rowIdCounter}`;
}

function Field({ label, error, required, children }) {
	const fieldId = useId();
	const errorId = `${fieldId}-error`;
	const control = cloneElement(children, {
		id: fieldId,
		required,
		'aria-invalid': error ? 'true' : undefined,
		'aria-describedby': error ? errorId : undefined,
	});

	return (
		<label className="detail-field">
			<span>
				{label}
				{required && <span aria-hidden="true"> *</span>}
			</span>
			{control}
			{error && (
				<small id={errorId} className="field-error">
					{error}
				</small>
			)}
		</label>
	);
}

function Section({ title, children }) {
	return (
		<section className="detail-section">
			<h2>{title}</h2>
			{children}
		</section>
	);
}

export default function CitizenPage() {
	const { id } = useParams();
	const [searchParams] = useSearchParams();
	const {
		records,
		loadState,
		changes,
		error: storageError,
		save: saveChanges,
	} = useOutletContext();
	const citizen = records.find((item) => String(item.id) === id);
	const backQuery = searchParams.get('from') || '';
	const backPath = {
		pathname: '/citizens',
		search: backQuery ? `?${backQuery}` : '',
	};

	if (loadState === 'loading') {
		return (
			<main className="detail-page">
				<p className="state-message" role="status">
					Загружаем карточку гражданина...
				</p>
			</main>
		);
	}

	if (loadState === 'error') {
		return (
			<main className="detail-page">
				<Link className="back-link" to={backPath}>
					Назад к картотеке
				</Link>
				<div className="state-message error-message" role="alert">
					<strong>Список граждан не загружен</strong>
				</div>
			</main>
		);
	}

	if (!citizen) {
		return (
			<main className="detail-page">
				<Link className="back-link" to={backPath}>
					Назад к картотеке
				</Link>
				<div className="state-message error-message" role="status">
					<strong>Гражданин с таким ID не найден.</strong>
				</div>
			</main>
		);
	}

	return (
		<CitizenForm
			key={id}
			{...{ citizen, changes, storageError, saveChanges, backPath }}
		/>
	);
}

function CitizenForm({
	citizen,
	changes,
	storageError,
	saveChanges,
	backPath,
}) {
	const formRef = useRef(null);
	const editRef = useRef(null);
	const returnFocus = useRef(false);
	const submitting = useRef(false);
	const [baseline, setBaseline] = useState(() =>
		getCitizenRecord(citizen, changes)
	);
	const [draft, setDraft] = useState(() => copy(baseline));
	const baselineRef = useRef(baseline);
	const [errors, setErrors] = useState({});
	const [message, setMessage] = useState('');
	const [editing, setEditing] = useState(false);
	const [messageType, setMessageType] = useState('');
	const focusErrorRef = useRef(false);
	const dirty = Boolean(
		draft && baseline && JSON.stringify(draft) !== JSON.stringify(baseline)
	);
	const blocker = useBlocker(dirty);
	const today = localDate();

	useEffect(() => {
		baselineRef.current = baseline;
	}, [baseline]);

	useEffect(() => {
		const handler = (event) => {
			if (dirty) {
				event.preventDefault();
				event.returnValue = '';
			}
		};
		window.addEventListener('beforeunload', handler);
		return () => window.removeEventListener('beforeunload', handler);
	}, [dirty]);

	useEffect(() => {
		if (blocker.state !== 'blocked') return;
		if (window.confirm('Есть несохраненные изменения. Уйти без сохранения?'))
			blocker.proceed();
		else blocker.reset();
	}, [blocker.state, blocker.proceed, blocker.reset]);

	useEffect(() => {
		if (!focusErrorRef.current || !Object.keys(errors).length) return;
		focusErrorRef.current = false;
		formRef.current?.querySelector('[aria-invalid="true"]')?.focus();
	}, [errors]);

	useEffect(() => {
		if (editing) formRef.current?.querySelector('input')?.focus();
		else if (returnFocus.current) {
			editRef.current?.focus();
			returnFocus.current = false;
		}
	}, [editing]);

	const setValue = (path, value) => {
		setDraft((current) => {
			const next = copy(current);
			const parts = path.split('.');
			let target = next;
			parts.slice(0, -1).forEach((part) => {
				target = target[part];
			});
			target[parts.at(-1)] = value;
			return next;
		});
		setErrors((current) => {
			const next = { ...current };
			delete next[path];
			return next;
		});
		setMessage('');
	};

	const addRow = (section, row) =>
		setDraft((current) => ({
			...current,
			[section]: [...current[section], row],
		}));

	function removeRow(section, index) {
		setDraft((current) => ({
			...current,
			[section]: current[section].filter((_, rowIndex) => rowIndex !== index),
		}));
		setErrors((current) =>
			Object.fromEntries(
				Object.entries(current).filter(
					([key]) => !key.startsWith(`${section}.`)
				)
			)
		);
	}

	function addAppeal() {
		const id = createRowId('local-appeal');
		addRow('appeals', {
			id,
			number: `Л-${id.slice('local-appeal-'.length)}`,
			subject: '',
			category: APPEAL_CATEGORIES[0],
			channel: appealChannels[0],
			description: '',
			assignee: '',
			receivedAt: today,
			dueAt: today,
			status: appealStatuses[0],
			result: '',
			closedAt: '',
		});
	}

	function save(event) {
		event.preventDefault();
		if (submitting.current) return;
		const next = copy(draft);
		next.appeals = next.appeals.map((appeal) => {
			const original = baselineRef.current.appeals.find(
				(row) => row.id === appeal.id
			);
			if (
				appeal.status === 'Закрыто' &&
				!appeal.closedAt &&
				original?.status !== 'Закрыто'
			)
				return { ...appeal, closedAt: today };
			if (appeal.status !== 'Закрыто') return { ...appeal, closedAt: '' };
			return appeal;
		});
		const nextErrors = validateCitizen(next, today);
		const hasErrors = Object.keys(nextErrors).length > 0;
		focusErrorRef.current = hasErrors;
		setErrors(nextErrors);
		if (hasErrors) {
			setMessage('Проверьте поля с ошибками.');
			setMessageType('error');
			return;
		}
		try {
			submitting.current = true;
			const saved = saveChanges(
				citizen.id,
				buildCitizenChanges(citizen, next, baseline)
			);
			const record = getCitizenRecord(citizen, saved);
			setDraft(copy(record));
			setBaseline(record);
			returnFocus.current = true;
			setEditing(false);
			setMessage('Изменения сохранены.');
			setMessageType('success');
		} catch (error) {
			submitting.current = false;
			setMessage(error.message);
			setMessageType('error');
		}
	}

	function startEdit() {
		submitting.current = false;
		setMessage('');
		setEditing(true);
	}

	function cancel() {
		returnFocus.current = true;
		setEditing(false);
		setDraft(copy(baselineRef.current));
		setErrors({});
		setMessage('');
		setMessageType('');
	}

	return (
		<main className="detail-page">
			<div className="detail-top">
				<Link className="back-link" to={backPath}>
					Назад к картотеке
				</Link>
			</div>
			<header className="detail-heading">
				<div>
					<h1>{baseline.name}</h1>
					<p className="page-description">ID гражданина: {draft.id}</p>
				</div>
				{!editing && (
					<button
						ref={editRef}
						className="primary-button"
						type="button"
						onClick={startEdit}
					>
						Редактировать
					</button>
				)}
			</header>
			{storageError && (
				<p className="storage-warning" role="status">
					Локальное хранилище недоступно. Сохраненные изменения не прочитаны.
				</p>
			)}
			<div
				className={messageType === 'error' ? 'form-error' : 'form-success'}
				role={messageType === 'error' ? 'alert' : 'status'}
			>
				{message}
			</div>
			{!editing ? (
				<CitizenRead record={baseline} />
			) : (
				<form ref={formRef} onSubmit={save} noValidate>
					<Section title="Основные сведения">
						<div className="detail-grid">
							<Field label="ФИО" required error={errors.name}>
								<input
									value={draft.name}
									onChange={(e) => setValue('name', e.target.value)}
								/>
							</Field>
							<Field label="Дата рождения" required error={errors.birthDate}>
								<input
									type="date"
									max={today}
									value={draft.birthDate}
									onChange={(e) => setValue('birthDate', e.target.value)}
								/>
							</Field>
							<Field label="Пол">
								<select
									value={draft.gender}
									onChange={(e) => setValue('gender', e.target.value)}
								>
									<option value="">Не указан</option>
									<option>Мужской</option>
									<option>Женский</option>
								</select>
							</Field>
							<Field label="Гражданство" required error={errors.citizenship}>
								<input
									value={draft.citizenship}
									onChange={(e) => setValue('citizenship', e.target.value)}
								/>
							</Field>
							<Field label="Примечание">
								<textarea
									value={draft.note}
									onChange={(e) => setValue('note', e.target.value)}
								/>
							</Field>
						</div>
					</Section>
					<Section title="Контакты и адреса">
						<div className="detail-grid">
							<Field label="Телефон">
								<input
									value={draft.phone}
									onChange={(e) => setValue('phone', e.target.value)}
								/>
							</Field>
							<Field label="Электронная почта" error={errors.email}>
								<input
									type="email"
									value={draft.email}
									onChange={(e) => setValue('email', e.target.value)}
								/>
							</Field>
							<Field label="Населенный пункт" required error={errors.city}>
								<input
									value={draft.city}
									onChange={(e) => setValue('city', e.target.value)}
								/>
							</Field>
							<Field
								label="Адрес регистрации"
								required
								error={errors.registrationAddress}
							>
								<input
									value={draft.registrationAddress}
									onChange={(e) =>
										setValue('registrationAddress', e.target.value)
									}
								/>
							</Field>
							<label className="check-field">
								<input
									type="checkbox"
									checked={draft.sameAddress}
									onChange={(e) => setValue('sameAddress', e.target.checked)}
								/>{' '}
								Адрес проживания совпадает с регистрацией
							</label>
							{!draft.sameAddress && (
								<Field
									label="Адрес проживания"
									required
									error={errors.residenceAddress}
								>
									<input
										value={draft.residenceAddress}
										onChange={(e) =>
											setValue('residenceAddress', e.target.value)
										}
									/>
								</Field>
							)}
							<Field label="Контактное лицо">
								<input
									value={draft.contactPerson}
									onChange={(e) => setValue('contactPerson', e.target.value)}
								/>
							</Field>
							<Field label="Телефон контактного лица">
								<input
									value={draft.contactPhone}
									onChange={(e) => setValue('contactPhone', e.target.value)}
								/>
							</Field>
						</div>
					</Section>
					<Section title="Документы">
						<div className="detail-grid">
							<Field label="Тип документа">
								<select
									value={draft.document.type}
									onChange={(e) => setValue('document.type', e.target.value)}
								>
									<option>Паспорт</option>
									<option>Свидетельство о рождении</option>
									<option>Иной документ</option>
								</select>
							</Field>
							<Field label="Серия">
								<input
									value={draft.document.series}
									onChange={(e) => setValue('document.series', e.target.value)}
								/>
							</Field>
							<Field label="Номер">
								<input
									value={draft.document.number}
									onChange={(e) => setValue('document.number', e.target.value)}
								/>
							</Field>
							<Field label="Дата выдачи" error={errors['document.issuedAt']}>
								<input
									type="date"
									max={today}
									value={draft.document.issuedAt}
									onChange={(e) =>
										setValue('document.issuedAt', e.target.value)
									}
								/>
							</Field>
							<Field label="Кем выдан">
								<input
									value={draft.document.issuedBy}
									onChange={(e) =>
										setValue('document.issuedBy', e.target.value)
									}
								/>
							</Field>
							<label className="check-field">
								<input
									type="checkbox"
									checked={draft.document.confirmed}
									onChange={(e) =>
										setValue('document.confirmed', e.target.checked)
									}
								/>{' '}
								Документ подтвержден
							</label>
							<Field label="Примечание">
								<textarea
									value={draft.document.note}
									onChange={(e) => setValue('document.note', e.target.value)}
								/>
							</Field>
						</div>
					</Section>
					<EditableTable
						title="Семья"
						rows={draft.family}
						section="family"
						onChange={setValue}
						onAdd={() =>
							addRow('family', {
								id: createRowId('family'),
								name: '',
								relation: 'Иное',
								birthDate: '',
								cohabits: false,
								phone: '',
								note: '',
							})
						}
						onRemove={removeRow}
						errors={errors}
						today={today}
					/>
					<EditableTable
						title="Образование и занятость"
						rows={draft.education}
						section="education"
						onChange={setValue}
						onAdd={() =>
							addRow('education', {
								id: createRowId('education'),
								type: 'Образование',
								organization: '',
								position: '',
								startYear: '',
								endYear: '',
								current: false,
								note: '',
							})
						}
						onRemove={removeRow}
						errors={errors}
						today={today}
					/>
					<Appeals
						rows={draft.appeals}
						onChange={(index, key, value) =>
							setValue(`appeals.${index}.${key}`, value)
						}
						onAdd={addAppeal}
						onRemove={(index) => removeRow('appeals', index)}
						errors={errors}
						today={today}
					/>
					<div className="form-actions">
						<button className="primary-button" type="submit">
							Сохранить
						</button>
						<button className="secondary-button" type="button" onClick={cancel}>
							Отмена
						</button>
					</div>
				</form>
			)}
		</main>
	);
}

function EditableTable({
	title,
	rows,
	section,
	onChange,
	onAdd,
	onRemove,
	errors,
	today,
}) {
	return (
		<Section title={title}>
			<table className="detail-table" aria-label={title}>
				<tbody>
					{rows.map((row, index) => (
						<tr key={row.id}>
							<th scope="row">{index + 1}</th>
							<td>
								<div className="related-row">
									{section === 'family' ? (
										<>
											<Field
												label="Имя родственника"
												required
												error={errors[`${section}.${index}.name`]}
											>
												<input
													value={row.name}
													onChange={(e) =>
														onChange(`${section}.${index}.name`, e.target.value)
													}
												/>
											</Field>
											<Field
												label="Степень родства"
												required
												error={errors[`${section}.${index}.relation`]}
											>
												<select
													value={row.relation}
													onChange={(e) =>
														onChange(
															`${section}.${index}.relation`,
															e.target.value
														)
													}
												>
													<option>Супруг</option>
													<option>Ребенок</option>
													<option>Родитель</option>
													<option>Иное</option>
												</select>
											</Field>
											<Field
												label="Дата рождения"
												error={errors[`${section}.${index}.birthDate`]}
											>
												<input
													type="date"
													max={today}
													value={row.birthDate}
													onChange={(e) =>
														onChange(
															`${section}.${index}.birthDate`,
															e.target.value
														)
													}
												/>
											</Field>
											<label className="check-field">
												<input
													type="checkbox"
													checked={row.cohabits}
													onChange={(e) =>
														onChange(
															`${section}.${index}.cohabits`,
															e.target.checked
														)
													}
												/>{' '}
												Совместное проживание
											</label>
											<Field label="Телефон">
												<input
													value={row.phone}
													onChange={(e) =>
														onChange(
															`${section}.${index}.phone`,
															e.target.value
														)
													}
												/>
											</Field>
											<Field label="Примечание">
												<textarea
													value={row.note}
													onChange={(e) =>
														onChange(`${section}.${index}.note`, e.target.value)
													}
												/>
											</Field>
										</>
									) : (
										<>
											<Field label="Вид записи">
												<select
													value={row.type}
													onChange={(e) =>
														onChange(`${section}.${index}.type`, e.target.value)
													}
												>
													<option>Образование</option>
													<option>Занятость</option>
												</select>
											</Field>
											<Field
												label="Учебное заведение или работодатель"
												error={errors[`${section}.${index}.organization`]}
											>
												<input
													value={row.organization}
													onChange={(e) =>
														onChange(
															`${section}.${index}.organization`,
															e.target.value
														)
													}
												/>
											</Field>
											<Field label="Специальность или должность">
												<input
													value={row.position}
													onChange={(e) =>
														onChange(
															`${section}.${index}.position`,
															e.target.value
														)
													}
												/>
											</Field>
											<Field
												label="Год начала"
												error={errors[`${section}.${index}.startYear`]}
											>
												<input
													type="number"
													min="1900"
													max={today.slice(0, 4)}
													value={row.startYear}
													onChange={(e) =>
														onChange(
															`${section}.${index}.startYear`,
															e.target.value
														)
													}
												/>
											</Field>
											<Field
												label="Год окончания"
												required={!row.current}
												error={errors[`${section}.${index}.endYear`]}
											>
												<input
													type="number"
													min="1900"
													max={today.slice(0, 4)}
													value={row.endYear}
													onChange={(e) =>
														onChange(
															`${section}.${index}.endYear`,
															e.target.value
														)
													}
												/>
											</Field>
											<label className="check-field">
												<input
													type="checkbox"
													checked={row.current}
													onChange={(e) =>
														onChange(
															`${section}.${index}.current`,
															e.target.checked
														)
													}
												/>{' '}
												Текущая запись
											</label>
											<Field label="Примечание">
												<textarea
													value={row.note}
													onChange={(e) =>
														onChange(`${section}.${index}.note`, e.target.value)
													}
												/>
											</Field>
										</>
									)}
									<button
										className="remove-button"
										type="button"
										onClick={() => onRemove(section, index)}
									>
										Удалить строку
									</button>
								</div>
							</td>
						</tr>
					))}
				</tbody>
			</table>
			{rows.length === 0 && <p>Нет записей</p>}
			<button
				className="secondary-button add-button"
				type="button"
				onClick={onAdd}
			>
				Добавить строку
			</button>
		</Section>
	);
}

function Appeals({ rows, onChange, onAdd, onRemove, errors, today }) {
	return (
		<Section title="Обращения">
			{!rows.length && <p className="missing-value">Нет обращений</p>}
			{rows.map((appeal, index) => (
				<article className="citizen-record" key={appeal.id}>
					<h3>{appeal.number}</h3>
					<div className="detail-grid">
						<Field
							label="Тема"
							required
							error={errors[`appeals.${index}.subject`]}
						>
							<input
								value={appeal.subject}
								onChange={(e) => onChange(index, 'subject', e.target.value)}
							/>
						</Field>
						<Field label="Статус">
							<select
								value={appeal.status}
								onChange={(e) => onChange(index, 'status', e.target.value)}
							>
								{appealStatuses.map((status) => (
									<option key={status}>{status}</option>
								))}
							</select>
						</Field>
						<Field
							label="Дата поступления"
							required
							error={errors[`appeals.${index}.receivedAt`]}
						>
							<input
								type="date"
								max={today}
								value={appeal.receivedAt}
								onChange={(e) => onChange(index, 'receivedAt', e.target.value)}
							/>
						</Field>
						<Field
							label="Срок"
							required
							error={errors[`appeals.${index}.dueAt`]}
						>
							<input
								type="date"
								min={appeal.receivedAt}
								value={appeal.dueAt}
								onChange={(e) => onChange(index, 'dueAt', e.target.value)}
							/>
						</Field>
						<Field label="Категория">
							<select
								value={appeal.category}
								onChange={(e) => onChange(index, 'category', e.target.value)}
							>
								{APPEAL_CATEGORIES.map((category) => (
									<option key={category}>{category}</option>
								))}
							</select>
						</Field>
						<Field label="Канал">
							<select
								value={appeal.channel}
								onChange={(e) => onChange(index, 'channel', e.target.value)}
							>
								{appealChannels.map((channel) => (
									<option key={channel}>{channel}</option>
								))}
							</select>
						</Field>
						<Field label="Исполнитель">
							<input
								value={appeal.assignee ?? ''}
								onChange={(e) => onChange(index, 'assignee', e.target.value)}
							/>
						</Field>
						{appeal.status === 'Закрыто' && (
							<Field
								label="Дата закрытия"
								error={errors[`appeals.${index}.closedAt`]}
							>
								<input
									type="date"
									min={appeal.receivedAt}
									value={appeal.closedAt}
									onChange={(e) => onChange(index, 'closedAt', e.target.value)}
								/>
							</Field>
						)}
						<Field label="Описание">
							<textarea
								value={appeal.description}
								onChange={(e) => onChange(index, 'description', e.target.value)}
							/>
						</Field>
						<Field
							label="Результат"
							required={appeal.status === 'Закрыто'}
							error={errors[`appeals.${index}.result`]}
						>
							<textarea
								value={appeal.result}
								onChange={(e) => onChange(index, 'result', e.target.value)}
							/>
						</Field>
					</div>
					<button
						className="remove-button add-button"
						type="button"
						onClick={() => onRemove(index)}
					>
						Удалить обращение
					</button>
				</article>
			))}
			<button
				className="secondary-button add-button"
				type="button"
				onClick={onAdd}
			>
				Добавить обращение
			</button>
		</Section>
	);
}
