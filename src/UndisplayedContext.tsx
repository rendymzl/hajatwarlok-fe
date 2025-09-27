import React, { createContext, useContext, useState } from 'react';
import type { ReactNode } from 'react';

interface UndisplayedContextType {
  shouldRefresh: boolean;
  triggerRefresh: () => void;
  resetRefresh: () => void;
}

const UndisplayedContext = createContext<UndisplayedContextType | undefined>(undefined);

export const UndisplayedProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [shouldRefresh, setShouldRefresh] = useState(false);

  const triggerRefresh = () => {
    setShouldRefresh(true);
  };

  const resetRefresh = () => {
    setShouldRefresh(false);
  };

  return (
    <UndisplayedContext.Provider value={{ shouldRefresh, triggerRefresh, resetRefresh }}>
      {children}
    </UndisplayedContext.Provider>
  );
};

export const useUndisplayed = () => {
  const context = useContext(UndisplayedContext);
  if (context === undefined) {
    throw new Error('useUndisplayed must be used within an UndisplayedProvider');
  }
  return context;
};