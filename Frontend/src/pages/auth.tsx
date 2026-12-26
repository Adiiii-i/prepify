import React from "react";
import AuthSwitch from "@/components/ui/auth-switch";

const AuthPage: React.FC = () => {
  return <AuthSwitch initialMode="signIn" />;
};

export default AuthPage;
