import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import InvitationAccept from './components/Auth/InvitationAccept.jsx';
import './index.css';
import { initSecurityGuard } from './utils/securityGuard';
import { ErrorBoundary } from './components/Common/ErrorBoundary';

try {
  initSecurityGuard();
} catch (_) {}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ErrorBoundary>
      {window.location.pathname === '/kich-hoat' ? <InvitationAccept /> : <App />}
    </ErrorBoundary>
  </React.StrictMode>,
);

