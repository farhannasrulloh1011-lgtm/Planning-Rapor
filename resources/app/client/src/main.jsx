import React from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource-variable/inter';
import 'boxicons/css/boxicons.min.css';
import App from './App.jsx';
import CursorGlow from './components/CursorGlow.jsx';
import './index.css';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
    <CursorGlow />
  </React.StrictMode>
);
