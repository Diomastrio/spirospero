import { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation } from "convex/react";
import { ArrowLeft, KeyRound, LogOut, Mail, Save, User } from "lucide-react";
import { toast } from "react-hot-toast";
import { api } from "../../convex/_generated/api";
import { useChangePassword, useLogout, useUser } from "../authentication/authHooks";
import { errorMessage } from "../lib/errors";

const ROLE_LABEL = { superuser: "Admin", writer: "Writer", reader: "Reader" };

export default function Profile() {
  const { user } = useUser();
  const { logout } = useLogout();
  const updateProfile = useMutation(api.users.updateProfile);
  const [name, setName] = useState(user?.name ?? "");
  const [saving, setSaving] = useState(false);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateProfile({ name });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't update profile"));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-2xl mx-auto">
        <Link to="/dashboard" className="flex items-center text-primary hover:underline mb-8 w-fit">
          <ArrowLeft size={18} className="mr-2" /> Dashboard
        </Link>
        <div className="bg-base-200 rounded-xl p-8 shadow-lg space-y-8">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 bg-primary/20 rounded-full flex items-center justify-center">
              <User size={32} className="text-primary" />
            </div>
            <div>
              <h1 className="text-2xl font-bold">Your profile</h1>
              <span className="badge badge-primary badge-sm">{ROLE_LABEL[user?.role] ?? "Writer"}</span>
            </div>
          </div>

          <form onSubmit={save} className="space-y-4">
            <label className="form-control">
              <span className="label-text font-medium mb-1">Display name (shown to co-authors and readers)</span>
              <input className="input input-bordered" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} />
            </label>
            <div className="flex items-center gap-2 text-sm opacity-80">
              <Mail size={16} /> {user?.email}
            </div>
            <button className="btn btn-primary btn-sm" disabled={saving || !name.trim()}>
              <Save size={16} /> Save
            </button>
          </form>

          <ChangePasswordForm />

          <div className="border-t border-base-300 pt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm opacity-70">
              You stay signed in on this device for up to 90 days (30 days without activity).
              To remove your account, ask the app admin.
            </p>
            <button className="btn btn-outline btn-sm" onClick={logout}>
              <LogOut size={16} /> Sign out
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function ChangePasswordForm() {
  const changePassword = useChangePassword();
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [signOutOthers, setSignOutOthers] = useState(true);
  const [saving, setSaving] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    if (newPassword !== confirm) {
      toast.error("The new passwords don't match.");
      return;
    }
    setSaving(true);
    try {
      await changePassword({ currentPassword, newPassword, signOutOtherSessions: signOutOthers });
      toast.success("Password changed");
      setCurrentPassword("");
      setNewPassword("");
      setConfirm("");
    } catch (err) {
      toast.error(errorMessage(err, "Couldn't change the password."));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={submit} className="border-t border-base-300 pt-6 space-y-3">
      <h2 className="font-semibold flex items-center gap-2">
        <KeyRound size={18} /> Change password
      </h2>
      <input
        type="password"
        className="input input-bordered w-full"
        placeholder="Current password"
        autoComplete="current-password"
        required
        value={currentPassword}
        onChange={(e) => setCurrentPassword(e.target.value)}
      />
      <div className="grid sm:grid-cols-2 gap-3">
        <input
          type="password"
          className="input input-bordered w-full"
          placeholder="New password"
          autoComplete="new-password"
          minLength={8}
          maxLength={100}
          required
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
        />
        <input
          type="password"
          className="input input-bordered w-full"
          placeholder="Repeat new password"
          autoComplete="new-password"
          required
          value={confirm}
          onChange={(e) => setConfirm(e.target.value)}
        />
      </div>
      <p className="text-xs opacity-70">At least 8 characters, with letters and numbers.</p>
      <label className="label cursor-pointer justify-start gap-2 w-fit">
        <input
          type="checkbox"
          className="checkbox checkbox-sm"
          checked={signOutOthers}
          onChange={(e) => setSignOutOthers(e.target.checked)}
        />
        <span className="label-text">Sign out my other devices</span>
      </label>
      <button className="btn btn-primary btn-sm" disabled={saving || !currentPassword || !newPassword}>
        Change password
      </button>
    </form>
  );
}
