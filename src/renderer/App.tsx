import React from 'react';
import { ToastProvider } from './components/Toast';
import MainPage from './pages/MainPage';
import './styles/global.css';

const App: React.FC = () => {
  return (
    <ToastProvider>
      <MainPage />
    </ToastProvider>
  );
};

export default App;
