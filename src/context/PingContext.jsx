import React, { createContext, useContext, useEffect, useState, useRef } from 'react';
import { isServiceActiveApi } from '../api/authApi';

const PingContext = createContext();

export const usePing = () => useContext(PingContext);

export const PingProvider = ({ children }) => {
  const [isBackendActive, setIsBackendActive] = useState(false);
  const [isWaking, setIsWaking] = useState(false);
  const [lastPingTime, setLastPingTime] = useState(null);
  const intervalRef = useRef(null);
  const wakeTimerRef = useRef(null);

  const checkPing = async () => {
    if (!isBackendActive && !wakeTimerRef.current) {
      wakeTimerRef.current = setTimeout(() => {
        setIsWaking(true);
      }, 2200);
    }

    try {
      const res = await isServiceActiveApi();
      const active = res.data === true;
      setIsBackendActive(active);
      if (active) {
        setIsWaking(false);
      }
      setLastPingTime(new Date());
    } catch (err) {
      setIsBackendActive(false);
      setIsWaking(true);
    } finally {
      if (wakeTimerRef.current) {
        clearTimeout(wakeTimerRef.current);
        wakeTimerRef.current = null;
      }
    }
  };

  useEffect(() => {
    checkPing();
    intervalRef.current = setInterval(checkPing, 30000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
      if (wakeTimerRef.current) clearTimeout(wakeTimerRef.current);
    };
  }, []);

  return (
    <PingContext.Provider value={{ isBackendActive, isWaking, lastPingTime, checkPing }}>
      {children}
    </PingContext.Provider>
  );
};
