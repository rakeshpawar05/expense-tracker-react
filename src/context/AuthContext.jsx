import React, { createContext, useContext, useState, useEffect, useRef } from 'react';
import { loginApi } from '../api/authApi';
import { getMonthNamesApi } from '../api/monthApi';

const AuthContext = createContext();

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [userDetails, setUserDetails] = useState(() => {
    const saved = localStorage.getItem('userDetails');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        return { userId: null, name: '', token: '' };
      }
    }
    return { userId: null, name: '', token: '' };
  });

  const [currentYearMonth, setCurrentYearMonth] = useState(() => {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    return `${year}-${month}`;
  });

  const [availableMonths, setAvailableMonths] = useState([]);
  const [loadingMonths, setLoadingMonths] = useState(false);
  const inFlightMonthsFetchRef = useRef(null);

  const isLogged = Boolean(userDetails?.token && userDetails?.userId);

  const fetchMonths = (userId) => {
    if (!userId) return Promise.resolve();
    if (inFlightMonthsFetchRef.current?.userId === userId) {
      return inFlightMonthsFetchRef.current.promise;
    }

    const promise = (async () => {
      try {
        setLoadingMonths(true);
        const res = await getMonthNamesApi(userId);
        if (Array.isArray(res.data)) {
          const sortedMonths = [...res.data].sort((a, b) => a.localeCompare(b));
          setAvailableMonths(sortedMonths);
          if (sortedMonths.length > 0 && !sortedMonths.includes(currentYearMonth)) {
            // If current month is not in list but list has items, default to the latest available month
            setCurrentYearMonth(sortedMonths[sortedMonths.length - 1]);
          }
        }
      } catch (err) {
        console.error('Failed to fetch available months:', err);
      } finally {
        setLoadingMonths(false);
        inFlightMonthsFetchRef.current = null;
      }
    })();

    inFlightMonthsFetchRef.current = { userId, promise };
    return promise;
  };

  useEffect(() => {
    if (userDetails?.userId) {
      fetchMonths(userDetails.userId);
    }
  }, [userDetails?.userId]);

  const login = async (credentials) => {
    const response = await loginApi(credentials);
    const data = response.data;
    const user = {
      userId: data.userId,
      name: data.name,
      email: data.email || credentials.userName || '',
      token: data.token,
    };
    setUserDetails(user);
    localStorage.setItem('jwtToken', data.token);
    localStorage.setItem('userDetails', JSON.stringify(user));

    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const defaultYm = `${year}-${month}`;
    setCurrentYearMonth(defaultYm);

    await fetchMonths(data.userId);
    return data;
  };

  const updateUserName = (newName) => {
    setUserDetails((prev) => {
      const updated = { ...prev, name: newName };
      localStorage.setItem('userDetails', JSON.stringify(updated));
      return updated;
    });
  };

  const updateAuthSession = ({ email, token }) => {
    if (token) {
      localStorage.setItem('jwtToken', token);
    }
    setUserDetails((prev) => {
      const updated = {
        ...prev,
        ...(email ? { email } : {}),
        ...(token ? { token } : {}),
      };
      localStorage.setItem('userDetails', JSON.stringify(updated));
      return updated;
    });
  };

  const logout = () => {
    setUserDetails({ userId: null, name: '', token: '' });
    localStorage.removeItem('jwtToken');
    localStorage.removeItem('userDetails');
    window.location.href = '/';
  };

  return (
    <AuthContext.Provider
      value={{
        isLogged,
        userDetails,
        currentYearMonth,
        setCurrentYearMonth,
        availableMonths,
        fetchMonths,
        updateUserName,
        updateAuthSession,
        login,
        logout,
        loadingMonths,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
