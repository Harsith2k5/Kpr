import { ReactNode } from 'react';

interface CardProps {
  children: ReactNode;
  className?: string;
  hover?: boolean;
}

export function Card({ children, className = '', hover = false }: CardProps) {
  return (
    <div
      className={`bg-slate-900/50 backdrop-blur-lg border border-white/10 rounded-xl p-6 shadow-xl ${
        hover ? 'hover:border-cyan-500/50 hover:shadow-cyan-500/20 transition-all duration-300' : ''
      } ${className}`}
    >
      {children}
    </div>
  );
}
