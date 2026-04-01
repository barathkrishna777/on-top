"use client";

import { createContext, useContext } from "react";

export type OpenCalendarOptions = { focusDate?: Date };

export type OpenCalendarFn = (opts?: OpenCalendarOptions) => void;

const OpenCalendarContext = createContext<OpenCalendarFn | null>(null);

export function OpenCalendarProvider({
  children,
  value,
}: {
  children: React.ReactNode;
  value: OpenCalendarFn;
}) {
  return (
    <OpenCalendarContext.Provider value={value}>
      {children}
    </OpenCalendarContext.Provider>
  );
}

/** Opens the header calendar panel; optional `focusDate` jumps the month view. */
export function useOpenCalendar(): OpenCalendarFn | null {
  return useContext(OpenCalendarContext);
}
