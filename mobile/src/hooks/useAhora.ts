import { useEffect, useState } from 'react';

/** Hora actual, refrescada cada 30 s para que los planes sigan "a la hora que es". */
export function useAhora() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);
  return ahora;
}
