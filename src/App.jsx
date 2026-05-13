import React from 'react';
import Avatar from './components/Avatar';
import './App.css';

/**
 * Root App component.
 * The entire UI lives in the Avatar — no layouts, no pages.
 * This is a desktop overlay, not a web app.
 */
export default function App() {
  return (
    <div className="app-overlay">
      <Avatar />
    </div>
  );
}
