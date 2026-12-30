import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route } from 'react-router-dom'
import App from './App.jsx'
import SmgApp from './smg/SmgApp.jsx'
import OnCloud9App from './oncloud9/OnCloud9App.jsx'
import ChildrensDay2027App from './childrensday2027/ChildrensDay2027App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<App />} />
        <Route path="/2shot_smg" element={<SmgApp />} />
        <Route path="/2shot_smg/*" element={<SmgApp />} />
        <Route path="/oncloud9" element={<OnCloud9App />} />
        <Route path="/oncloud9/*" element={<OnCloud9App />} />
        <Route path="/childrensday2027" element={<ChildrensDay2027App />} />
        <Route path="/childrensday2027/*" element={<ChildrensDay2027App />} />
      </Routes>
    </BrowserRouter>
  </React.StrictMode>,
)