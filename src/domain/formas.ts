import type { ComponentProps } from 'react';
import type { MaterialCommunityIcons } from '@expo/vector-icons';

export type Forma = 'pastilla' | 'jarabe' | 'gotas' | 'inyeccion' | 'inhalador' | 'crema' | 'otro';

type Icono = ComponentProps<typeof MaterialCommunityIcons>['name'];

export const FORMAS: { id: Forma; nombre: string; icono: Icono; ejemploDosis: string }[] = [
  { id: 'pastilla', nombre: 'Pastilla', icono: 'pill', ejemploDosis: 'Ej. 1 pastilla de 500 mg' },
  { id: 'jarabe', nombre: 'Jarabe', icono: 'bottle-tonic-plus-outline', ejemploDosis: 'Ej. 10 ml' },
  { id: 'gotas', nombre: 'Gotas', icono: 'eyedropper', ejemploDosis: 'Ej. 3 gotas en cada ojo' },
  { id: 'inyeccion', nombre: 'Inyección', icono: 'needle', ejemploDosis: 'Ej. 10 unidades' },
  { id: 'inhalador', nombre: 'Inhalador', icono: 'spray', ejemploDosis: 'Ej. 2 inhalaciones' },
  { id: 'crema', nombre: 'Crema', icono: 'lotion-outline', ejemploDosis: 'Ej. Capa fina en la zona' },
  { id: 'otro', nombre: 'Otro', icono: 'medical-bag', ejemploDosis: 'Ej. 1 sobre' },
];

export function infoForma(f: Forma | undefined) {
  return FORMAS.find((x) => x.id === f) ?? FORMAS[0];
}
