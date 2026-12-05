import { useNavigate } from "react-router-dom";
import { useLoginSalesMutation } from "@/redux-store/services/adminApi";
import { useAuthScreen } from "@/hooks/useAuthScreen";
import RoleLoginForm from "@/mainComponents/shared/RoleLoginForm";

const LoginSales = () => {
  const navigate = useNavigate();
  useAuthScreen();
  const [loginSales, { isLoading }] = useLoginSalesMutation();

  return (
    <RoleLoginForm
      brandRole='Sales Access'
      title='Sales Login'
      subtitle='Honda Dealership — Sales Portal'
      redirectPath='/sales/dashboard'
      theme='light'
      isLoading={isLoading}
      links={[
        { to: "/finance-team/login", label: "Sign in as Finance" },
        { to: "/manager-login", label: "Sign in as Branch Admin" },
        { to: "/service-admin/login", label: "Sign in as Service Admin" },
        { to: "/part-admin/login", label: "Sign in as Parts Admin" },
        { to: "/", label: "Go to HomePage" },
      ]}
      onPasswordLogin={async (credentials) => {
        const result = await loginSales(credentials).unwrap();
        if (result.success) navigate("/sales/dashboard", { replace: true });
      }}
    />
  );
};

export default LoginSales;
