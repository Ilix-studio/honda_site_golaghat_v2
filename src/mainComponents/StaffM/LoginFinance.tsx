import { useNavigate } from "react-router-dom";
import { useLoginFinanceMutation } from "@/redux-store/services/adminApi";
import { useAuthScreen } from "@/hooks/useAuthScreen";
import RoleLoginForm from "@/mainComponents/shared/RoleLoginForm";

const LoginFinance = () => {
  const navigate = useNavigate();
  useAuthScreen();
  const [loginFinance, { isLoading }] = useLoginFinanceMutation();

  return (
    <RoleLoginForm
      brandRole='Finance Access'
      title='Finance Login'
      subtitle='Honda Dealership — Finance Portal'
      redirectPath='/finance-team/dashboard'
      theme='light'
      isLoading={isLoading}
      links={[
        { to: "/sales/login", label: "Sign in as Sales" },
        { to: "/manager-login", label: "Sign in as Branch Admin" },
        { to: "/", label: "Go to HomePage" },
      ]}
      onPasswordLogin={async (credentials) => {
        const result = await loginFinance(credentials).unwrap();
        if (result.success) navigate("/finance-team/dashboard", { replace: true });
      }}
    />
  );
};

export default LoginFinance;
