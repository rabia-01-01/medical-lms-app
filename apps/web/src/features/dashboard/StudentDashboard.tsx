import React from "react";
import { useAuth } from "../../shared/context/AuthContext";
import { NeetDashboard } from "./NeetDashboard";
import { ImatDashboard } from "./ImatDashboard";

export const StudentDashboard: React.FC = () => {
  const { activeTrack } = useAuth();

  if (activeTrack === "IMAT") {
    return <ImatDashboard />;
  }

  return <NeetDashboard />;
};
