import type { Tono } from './ajustes';

/** Archivos de sonido de cada tono (para escucharlos dentro de la app). */
export const SONIDOS: Record<Tono, number> = {
  alarma: require('../../assets/sounds/alarma.wav'),
  alarma_clasica: require('../../assets/sounds/alarma_clasica.wav'),
  alarma_suave: require('../../assets/sounds/alarma_suave.wav'),
  alarma_intensa: require('../../assets/sounds/alarma_intensa.wav'),
};
