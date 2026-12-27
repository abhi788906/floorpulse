import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  type FloorPulseSession,
  type GeofenceState,
  type WorkspaceTab,
  createInitialGeofence,
  disconnectOutsideOffice,
  reconnectInsideOffice,
} from '../services/amplifyClient';
import {
  DEFAULT_CAMPUS_PERIMETER,
  evaluateCampusGeofence,
  type GeoCoordinates,
} from '../engine/geofence';

interface FloorPulseContextValue {
  theme: 'light' | 'dark';
  toggleTheme: () => void;
  activeTab: WorkspaceTab;
  setActiveTab: (tab: WorkspaceTab) => void;
  session: FloorPulseSession;
  geofence: GeofenceState;
  lastDistanceMeters: number;
  leaveOfficeGeofence: () => void;
  enterOfficeGeofence: () => void;
  updateDeskCoords: (coords: { x: number; y: number }) => void;
  applyGpsCheck: (coords: GeoCoordinates, wifiConnected: boolean) => { inside: boolean; distanceMeters: number };
}

const FloorPulseContext = createContext<FloorPulseContextValue | null>(null);

export const FloorPulseProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [theme, setTheme] = useState<'light' | 'dark'>('dark');
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('map');
  const [geofence, setGeofence] = useState<GeofenceState>(() => createInitialGeofence());
  const [lastDistanceMeters, setLastDistanceMeters] = useState<number>(12);
  const [session] = useState<FloorPulseSession>({
    mode: 'SANDBOX',
    userName: 'Abhishek Gupta',
    roleTitle: 'Senior DevSecOps Engineer',
    officeName: DEFAULT_CAMPUS_PERIMETER.name,
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const toggleTheme = () => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));

  const leaveOfficeGeofence = () => {
    setLastDistanceMeters(420);
    setGeofence((prev) => disconnectOutsideOffice(prev));
  };

  const enterOfficeGeofence = () => {
    setLastDistanceMeters(12);
    setGeofence((prev) => reconnectInsideOffice(prev));
  };

  const updateDeskCoords = (coords: { x: number; y: number }) => {
    setGeofence((prev) => {
      if (!prev.monitoringActive || !prev.inOfficeGeofence) {
        return prev;
      }
      return {
        ...prev,
        deskCoords: coords,
        lastCheckedIso: new Date().toISOString(),
      };
    });
  };

  const applyGpsCheck = (coords: GeoCoordinates, wifiConnected: boolean) => {
    const result = evaluateCampusGeofence(geofence, coords, wifiConnected, DEFAULT_CAMPUS_PERIMETER);
    setLastDistanceMeters(result.distanceMeters);
    setGeofence(result.nextState);
    return { inside: result.insidePerimeter, distanceMeters: result.distanceMeters };
  };

  return (
    <FloorPulseContext.Provider
      value={{
        theme,
        toggleTheme,
        activeTab,
        setActiveTab,
        session,
        geofence,
        lastDistanceMeters,
        leaveOfficeGeofence,
        enterOfficeGeofence,
        updateDeskCoords,
        applyGpsCheck,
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
