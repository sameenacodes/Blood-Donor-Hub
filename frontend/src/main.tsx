import React from 'react'; import ReactDOM from 'react-dom/client'; import { BrowserRouter } from 'react-router-dom'; import App from './App'; import { AuthProvider } from './context/Auth'; import { ThemeProvider } from './context/Theme'; import { LangProvider } from './context/Lang'; import './index.css';
ReactDOM.createRoot(document.getElementById('root')!).render(<React.StrictMode><BrowserRouter><ThemeProvider><LangProvider><AuthProvider><App /></AuthProvider></LangProvider></ThemeProvider></BrowserRouter></React.StrictMode>);

if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); }); // installable PWA + offline shell + push
