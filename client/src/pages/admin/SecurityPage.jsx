import AccountSecurity from "../../components/auth/AccountSecurity";
import Seo from "../../components/common/Seo";
import ConnectedAccounts from "../../components/auth/ConnectedAccounts";

export default function SecurityPage() {
  return (
    <div className="space-y-5">
      <Seo title="Security" />
      <div>
        <h1 className="text-2xl font-bold text-choco">Settings and security</h1>
        <p className="text-sm text-gray-500">Protect your account and review where you are signed in.</p>
      </div>
      <ConnectedAccounts />
      <AccountSecurity />
    </div>
  );
}
