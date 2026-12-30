import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import SmgApp from './smg/SmgApp.jsx'
import OnCloud9App from './oncloud9/OnCloud9App.jsx'
import ChildrensDay2027App from './childrensday2027/ChildrensDay2027App.jsx'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <Routes>
        {/* Temporary: the 2-Shot planner (App.jsx) normally lives at "/" */}
        <Route path="/" element={<Navigate to="/childrensday2027" replace />} />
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