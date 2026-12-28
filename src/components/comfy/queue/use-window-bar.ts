import { cva } from 'class-variance-authority';
import { useState } from 'react';

const REVEAL_FROM_TOP = 56;

export const floatBar = cva(
  'absolute inset-x-0 top-0 z-20 transition-opacity focus-within:opacity-100',
  {
    variants: {
      near: {
        true: 'opacity-100',
        false: `pointer-events-none opacity-0 focus-within:pointer-events-auto
          pointer-coarse:pointer-events-auto pointer-coarse:opacity-75`,
      },
    },
  },
);

export function useWindowBar(): {
  readonly near: boolean;
  readonly onPointerMove: (event: React.PointerEvent<HTMLElement>) => void;
  readonly onPointerLeave: () => void;
} {
  const [near, setNear] = useState(false);
  const onPointerMove = (event: React.PointerEvent<HTMLElement>): void => {
    const top = event.currentTarget.getBoundingClientRect().top;
    setNear(event.clientY - top <= REVEAL_FROM_TOP);
  };
  return { near, onPointerMove, onPointerLeave: () => setNear(false) };
}
