import React from "react";
import { useAuth } from "../../shared/context/AuthContext";
import { NeetDashboard } from "./NeetDashboard";
import { ImatDashboard } from "./ImatDashboard";
import { ConsultantDashboard } from "../consultancy/ConsultantDashboard";

export const StudentDashboard: React.FC = () => {
  const { activeTrack, userRole } = useAuth();

  if (userRole === "CONSULTANT_AGENT") {
    return <ConsultantDashboard />;
  }

  if (activeTrack === "IMAT") {
    return <ImatDashboard />;
  }

  return <NeetDashboard />;
};
