"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { useEffects } from "@/lib/effects";

export function PageTransition({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { reducedMotion } = useEffects();

  if (reducedMotion) {
    return (
      <motion.div
        key={pathname}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.18 }}
      >
        {children}
      </motion.div>
    );
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      <motion.div
        key={pathname}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.25, ease: "easeOut" }}
        className="relative"
      >
        {/* Horizontal neon light-sweep wipe */}
        <motion.div
          initial={{ x: "-100%", opacity: 0.9 }}
          animate={{ x: "120%", opacity: 0 }}
          transition={{ duration: 0.55, ease: "easeInOut" }}
          className="pointer-events-none fixed inset-y-0 left-0 w-1/3 z-[60] bg-gradient-to-r from-transparent via-neongreen/20 to-transparent skew-x-[-16deg]"
          aria-hidden="true"
        />
        {children}
      </motion.div>
    </AnimatePresence>
  );
}
