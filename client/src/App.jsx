import React, { useEffect, useState } from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import axios from 'axios';
import { useDispatch, useSelector } from 'react-redux';

import Home from './pages/Home';
import AdminDashboard from './pages/AdminDashboard';
import ComponentGenerator from './pages/ComponentGenerator';
import PricingPage from './pages/Pricingpage';
import ComponentsPage from './pages/Componentspage';
import MyComponentsPage from './pages/MyComponentsPage';

import {
  setAllComponents,
  setAllUsers,
  setAuthLoaded,
  setUserData
} from './redux/userSlice';

export const ServerUrl = import.meta.env.MODE === "development" ? "http://localhost:8000" : "";

function App() {
  const dispatch = useDispatch();
  const userData = useSelector((state) => state.user.userData);

  const [authChecked, setAuthChecked] = useState(false);

  //  Auth check (NON-BLOCKING)
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const res = await axios.get(
          `${ServerUrl}/api/user/currentuser`,
          { withCredentials: true }
        );
        dispatch(setUserData(res.data));
      } catch (error) {
        dispatch(setUserData(null)); // guest user
      } finally {
        setAuthChecked(true);
        dispatch(setAuthLoaded(true));
      }
    };

    fetchUser();
  }, [dispatch]);

  //  Fetch extra data ONLY if admin/user exists
  useEffect(() => {
    if (!userData) return;

    const fetchExtraData = async () => {
      try {
        const componentsRes = await axios.get(`${ServerUrl}/api/component/all-components`, {
          withCredentials: true
        });
        dispatch(setAllComponents(componentsRes.data));

        // user list is admin-only on the server
        if (userData.role === "admin") {
          const usersRes = await axios.get(`${ServerUrl}/api/user/all-users`, {
            withCredentials: true
          });
          dispatch(setAllUsers(usersRes.data));
        }

      } catch (error) {
        console.error("Extra API Error:", error);
      }
    };

    fetchExtraData();
  }, [userData, dispatch]);

  // ❌ REMOVE full screen loader
  // ✔️ Instead allow render immediately

  return (
    <>
      {/* Optional: small top loader */}
      {!authChecked && (
        <div className="fixed top-0 left-0 w-full h-1 bg-purple-500 animate-pulse z-50" />
      )}

      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/generate" element={<ComponentGenerator />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/component" element={<ComponentsPage />} />
        <Route path="/my-components" element={<MyComponentsPage />} />
        {/* unknown URLs go home instead of showing a blank page */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}

export default App;