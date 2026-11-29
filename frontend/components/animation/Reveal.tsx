"use client";
import { type ReactNode } from "react";
import { motion } from "motion/react";

export function Reveal({
  children,
  reduced = false,
  className = "",
}: {
  children: ReactNode;
  reduced?: boolean;
  className?: string;
}) {
  if (reduced) {
    return <div className={className}>{children}</div>;
  }
  return (
    <motion.div
      className={className}
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
    >
      {children}
    </motion.div>
  );
}
