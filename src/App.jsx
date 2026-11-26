import React, { useEffect, useState } from 'react';
import { createBrowserRouter, Navigate, Outlet } from 'react-router-dom';
import { readCitizenChanges, saveCitizenChanges } from './logic/citizen.js';
import Navigation from './components/Navigation.jsx';
import CitizenPage from './pages/CitizenPage.jsx';
import DashboardPage from './pages/DashboardPage.jsx';
import RegistryPage from './pages/RegistryPage.jsx';
import citizensUrl from '../data/users.json?url&no-inline';

function CitizenStore() {
  const [records, setCitizens] = useState([]);
  const [storage, setStorage] = useState(() => {
    try {
      return { changes: readCitizenChanges(), error: '' };
    } catch (error) {
      return { changes: {}, error: error.message };
    }
  });
  const [loadState, setLoadState] = useState('loading');
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    setLoadState('loading');
    fetch(citizensUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('Не удалось получить список граждан.');
        return response.json();
      })
      .then((records) => {
        if (!Array.isArray(records)) throw new Error('Формат списка граждан не распознан.');
        setCitizens(records);
        setLoadState('ready');
      })
      .catch((error) => {
        if (error.name === 'AbortError') return;
        setLoadState('error');
      });
    return () => controller.abort();
  }, [loadAttempt]);

  function save(id, patch) {
    const changes = saveCitizenChanges(id, patch);
    setStorage({ changes, error: '' });
  }

  return (
    <>
      <Navigation />
      <Outlet context={{ records, loadState, setLoadState, setLoadAttempt, ...storage, save }} />
    </>
  );
}

export const router = createBrowserRouter([
  {
    element: <CitizenStore />,
    children: [
      { path: '/', element: <DashboardPage /> },
      { path: '/dashboard', element: <Navigate to="/" replace /> },
      { path: '/citizens', element: <RegistryPage /> },
      { path: '/citizens/:id', element: <CitizenPage /> },
    ],
  },
]);
