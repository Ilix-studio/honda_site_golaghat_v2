import { useState } from "react";
import toast from "react-hot-toast";
import { Loader2, Save } from "lucide-react";
import { Button } from "@/components/ui/button";
import MembershipPicker from "./MembershipPicker";
import { useUpdateSaleFormMembershipMutation } from "@/redux-store/services/saleFormApi";
import type { SaleFormData } from "@/types/saleForm.types";

/** Edit the warranty and membership of a saved form — open to Sales, Finance
 *  and Branch-Admin even after the form was submitted or approved. */
const MembershipEditor = ({ id, form }: { id: string; form: SaleFormData }) => {
  const [membership, setMembership] = useState(form.membership);
  const [plans, setPlans] = useState(form.vas_plans ?? []);
  const [dirty, setDirty] = useState(false);
  const [save, { isLoading }] = useUpdateSaleFormMembershipMutation();

  const onSave = async () => {
    try {
      await save({ id, membership, vas_plans: plans }).unwrap();
      toast.success("Warranty and membership updated");
      setDirty(false);
    } catch (e) {
      toast.error((e as { data?: { message?: string } })?.data?.message || "Could not update");
    }
  };

  return (
    <div className='space-y-3'>
      <MembershipPicker
        membership={membership}
        plans={plans}
        cc={form.vehicle.cc}
        onChange={(m, p) => {
          setMembership(m);
          setPlans(p);
          setDirty(true);
        }}
      />
      <Button size='sm' disabled={!dirty || isLoading} onClick={onSave}>
        {isLoading ? <Loader2 className='h-4 w-4 animate-spin mr-1' /> : <Save className='h-4 w-4 mr-1' />}
        Save changes
      </Button>
    </div>
  );
};

export default MembershipEditor;
