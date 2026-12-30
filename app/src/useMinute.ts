import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

const now = () => new Date().getHours() * 60 + new Date().getMinutes();
/** Minutes after midnight, for what changes in the course of a day while the app stays open */
export function useMinute() {
  const [minute, setMinute] = useState(now);
  useEffect(() => {
    const look = () => setMinute(now());
    const timer = setInterval(look, 20_000);
    const awake = AppState.addEventListener('change', look);
    return () => {
      clearInterval(timer);
      awake.remove();
    };
  }, []);
  return minute;
}
