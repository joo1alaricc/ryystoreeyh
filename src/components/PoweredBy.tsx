import { AppIcon } from "./dashboard/Icon";

export default function Powered() {

  return (
    <div className="flex items-center gap-1 py-4 text-[13px] font-medium text-[#9999aa]">
      <AppIcon size={18} />
      <span className="font-semibold text-[#555563]">RYY STORE</span>
      <span>· Aplikasi Premium Resmi Indonesia</span>
    </div>
  );
}
