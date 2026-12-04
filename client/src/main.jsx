// =====================================================================
// client/src/main.jsx  --  WHERE THE BROWSER STARTS
// =====================================================================
// MAIN IDEA: index.html has an empty <div id="root">. This file finds that
// div and tells React: "draw the <App /> component inside it."
// The .scss import loads ALL the styles (Vite turns SCSS into plain CSS).

import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './styles/main.scss';

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
