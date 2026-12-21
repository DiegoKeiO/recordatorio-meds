import { useCallback, useEffect, useState } from 'react';
import { listarMedicamentos, suscribirCambios, tomasRegistradas } from '../data/db';
import type { Medicamento } from '../domain/tipos';

/** Lista de medicamentos que se recarga sola cuando hay cambios en la base. */
export function useMedicamentos() {
  const [meds, setMeds] = useState<Medicamento[]>([]);
  const [cargando, setCargando] = useState(true);

  const recargar = useCallback(async () => {
    const lista = await listarMedicamentos();
    setMeds(lista);
    setCargando(false);
  }, []);

  useEffect(() => {
    recargar();
    return suscribirCambios(recargar);
  }, [recargar]);

  return { meds, cargando, recargar };
}

/** Tomas registradas como "tomadas" dentro de un rango de fechas. */
export function useTomasRegistradas(desde: string, hasta: string) {
  const [set, setSet] = useState<Set<string>>(new Set());
  useEffect(() => {
    let vivo = true;
    const cargar = () => tomasRegistradas(desde, hasta).then((s) => vivo && setSet(s));
    cargar();
    const off = suscribirCambios(cargar);
    return () => {
      vivo = false;
      off();
    };
  }, [desde, hasta]);
  return set;
}
