import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  type FloorPulseSession,
  type GeofenceState,
  type WorkspaceTab,
  createInitialGeofence,
  disconnectOutsideOffice,
  reconnectInsideOffice,
} from '../services/amplifyClient';

interface FloorPulseContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  session: FloorPulseSession;
  geofence: GeofenceState;
  leaveOfficeGeofence: () => void;
  enterOfficeGeofence: () => void;
}

const FloorPulseContext = createContext<FloorPulseContextValue | null>(null);

export const FloorPulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('map');
  const [geofence, setGeofence] = useState<GeofenceState>(() => createInitialGeofence());
  const [session] = useState<FloorPulseSession>({
    mode: 'SANDBOX',
    userName: 'Abhishek Gupta',
    roleTitle: 'Senior DevSecOps Engineer',
    officeName: 'Bengaluru Tech Park · Floor 4',
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  const leaveOfficeGeofence = () => setGeofence((prev) => disconnectOutsideOffice(prev));
  const enterOfficeGeofence = () => setGeofence((prev) => reconnectInsideOffice(prev));

  return (
    <FloorPulseContext.Provider
      value={{
        theme,
        toggleTheme,
        activeTab,
        setActiveTab,
        session,
        geofence,
        leaveOfficeGeofence,
        enterOfficeGeofence,
      }}
    >
      {children}
    </FloorPulseContext.Provider>
  );
};

export function useFloorPulse(): FloorPulseContextValue {
  const ctx = useContext(FloorPulseContext);
  if (!ctx) throw new Error('useFloorPulse must be used within FloorPulseProvider');
  return ctx;
}
