import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, MemoryRouter } from 'react-router-dom';
import './index.css';
import App from './App';
import { LangProvider } from './lib/LangProvider';

// When the Tracker shows this site inside a frame without its own address (single-file phone demo), it passes the route.
const embeddedRoute = (window as unknown as { __ROUTE__?: string }).__ROUTE__;
const Router = embeddedRoute ? MemoryRouter : BrowserRouter;
const routerProps = embeddedRoute ? { initialEntries: [embeddedRoute] } : {};

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router {...routerProps}>
      <LangProvider>
        <App />
      </LangProvider>
    </Router>
  </StrictMode>,
);
