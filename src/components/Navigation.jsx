import React from 'react';
import { Link, NavLink } from 'react-router-dom';

export default function Navigation() {
  return (
    <header className="topbar">
      <Link className="wordmark" to="/">
        <span>Учет граждан</span>
      </Link>
      <nav className="main-nav" aria-label="Основная навигация">
        <NavLink to="/" end>Сводка</NavLink>
        <NavLink to="/citizens">Картотека</NavLink>
      </nav>
    </header>
  );
}
