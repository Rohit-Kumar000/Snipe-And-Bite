import { useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import { FiCamera, FiTrash2, FiCheckCircle, FiAlertCircle } from "react-icons/fi";
import { updateProfile, uploadProfileImage, removeProfileImage } from "../../features/auth/authSlice";
import { ROLE_LABELS, ROLE_STYLES } from "../../utils/roles";
import { formatDateTime } from "../../utils/formatDate";
import Avatar from "../../components/common/Avatar";
import Seo from "../../components/common/Seo";
import ConnectedAccounts from "../../components/auth/ConnectedAccounts";
import { PageHeader, Field } from "../../components/admin/ui";
import { optimizeImage } from "../../utils/image";

const TYPES = ["image/jpeg", "image/png", "image/webp"];

// The signed-in team member's own profile. It reads and writes the same account as the customer profile page.
export default function AdminProfile() {
  const dispatch = useDispatch();
  const user = useSelector((state) => state.auth.user);
  const [name, setName] = useState(user.name);
  const [phone, setPhone] = useState(user.phone || "");
  const [saving, setSaving] = useState(false);

  const pick = (kind) => async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    if (!TYPES.includes(file.type)) return toast.error("Choose a JPG, PNG or WEBP image");
    if (file.size > 3 * 1024 * 1024) return toast.error("Image must be smaller than 3 MB");
    try { await dispatch(uploadProfileImage({ kind, file })).unwrap(); toast.success(kind === "avatar" ? "Profile picture updated" : "Cover image updated"); } catch (message) { toast.error(message); }
    return undefined;
  };
  const drop = (kind) => async () => { try { await dispatch(removeProfileImage(kind)).unwrap(); toast.success("Image removed"); } catch (message) { toast.error(message); } };

  const save = async (event) => {
    event.preventDefault();
    if (phone && !/^[6-9]\d{9}$/.test(phone)) return toast.error("Enter a valid 10 digit mobile number");
    setSaving(true);
    try { await dispatch(updateProfile({ name, phone })).unwrap(); toast.success("Profile updated"); } catch (message) { toast.error(message); } finally { setSaving(false); }
    return undefined;
  };

  return (
    <div className="space-y-5">
      <Seo title="My profile" />
      <PageHeader eyebrow="Account" title="My Profile" subtitle="Your details are shared with the website and the team." />

      <div className="card overflow-hidden">
        <div className="relative h-36 sm:h-48" style={{ background: user.cover ? undefined : "linear-gradient(135deg, #ffa94d, #ff7a00 60%, #e06b00)" }}>
          {user.cover && <img src={optimizeImage(user.cover)} alt="" className="h-full w-full object-cover object-center" decoding="async" onError={(e) => { e.currentTarget.style.display = "none"; }} />}
          <div className="absolute right-3 top-3 flex gap-2">
            <label className="btn-dark btn-sm cursor-pointer !bg-black/55 !text-white backdrop-blur"><FiCamera /> {user.cover ? "Change cover" : "Add cover"}<input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick("cover")} /></label>
            {user.cover && <button type="button" onClick={drop("cover")} className="btn-dark btn-sm !bg-black/55 !text-white backdrop-blur" aria-label="Remove cover"><FiTrash2 /></button>}
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-4 px-5 pb-5">
          <div className="relative -mt-12">
            <div className="rounded-full p-1" style={{ background: "var(--surface)" }}><Avatar user={user} size={88} /></div>
            <label className="absolute bottom-0 right-0 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-brand text-white shadow" aria-label="Change profile picture"><FiCamera size={14} /><input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={pick("avatar")} /></label>
          </div>
          <div className="min-w-0 flex-1 pt-3">
            <p className="truncate text-xl font-bold text-choco">{user.name}</p>
            <p className="flex flex-wrap items-center gap-2 text-sm text-gray-500"><span className={`badge ${ROLE_STYLES[user.role]}`}>{ROLE_LABELS[user.role]}</span>{user.designation && <span>{user.designation}</span>}</p>
          </div>
          {user.avatar && <button type="button" onClick={drop("avatar")} className="btn-ghost btn-sm">Remove photo</button>}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[2fr_1fr]">
        <form onSubmit={save} className="card grid gap-4 p-5 sm:grid-cols-2">
          <h2 className="font-semibold text-choco sm:col-span-2">Personal details</h2>
          <Field label="Full name"><input className="input" required minLength={2} maxLength={50} value={name} onChange={(e) => setName(e.target.value)} /></Field>
          <Field label="Mobile number"><input className="input" inputMode="numeric" maxLength={10} value={phone} onChange={(e) => setPhone(e.target.value.replace(/\D/g, ""))} placeholder="10 digit number" /></Field>
          <Field label="Email" hint="Your email can only be changed by the Super Admin."><input className="input" value={user.email} disabled /></Field>
          <Field label="Role"><input className="input" value={ROLE_LABELS[user.role]} disabled /></Field>
          <div className="sm:col-span-2"><button className="btn-primary" disabled={saving}>{saving ? "Saving..." : "Save changes"}</button></div>
        </form>

        <aside className="card space-y-3 p-5 text-sm">
          <h2 className="font-semibold text-choco">Account status</h2>
          <p className="flex items-center gap-2">{user.emailVerified ? <FiCheckCircle className="text-green-600" /> : <FiAlertCircle className="text-amber-500" />}{user.emailVerified ? "Email confirmed" : "Email not confirmed"}</p>
          <p className="flex items-center gap-2">{user.twoFactorEnabled ? <FiCheckCircle className="text-green-600" /> : <FiAlertCircle className="text-amber-500" />}Two-step verification {user.twoFactorEnabled ? "on" : "off"}</p>
          {user.lastLoginAt && <p style={{ color: "var(--muted)" }}>Last sign in {formatDateTime(user.lastLoginAt)}</p>}
          <Link to="/admin/security" className="inline-block font-semibold text-brand hover:underline">Security settings</Link>
        </aside>
      </div>

      <ConnectedAccounts />
    </div>
  );
}
