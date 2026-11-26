import React from 'react';

export default function Pagination({ page, totalPages, onPageChange }) {
  return (
    <nav className="pagination" aria-label="Страницы списка граждан">
      <span className="page-summary">Страница {page} из {totalPages}</span>
      <div className="page-controls">
        <button
          type="button"
          aria-label="Предыдущая страница"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16"><path d="M10 3 5 8l5 5" /></svg>
        </button>
        <button
          type="button"
          aria-label="Следующая страница"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
        >
          <svg aria-hidden="true" viewBox="0 0 16 16"><path d="m6 3 5 5-5 5" /></svg>
        </button>
      </div>
    </nav>
  );
}
