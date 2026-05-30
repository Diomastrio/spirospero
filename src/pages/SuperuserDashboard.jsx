import React, { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Loader, Edit, ShieldAlert, ChevronDown, ChevronUp, Book } from "lucide-react";
import { formatDistanceToNow, format } from "date-fns";
import toast from "react-hot-toast";

const SuperuserDashboard = () => {
  const usersWithStats = useQuery(api.users.getAllWithStats);
  const updateUser = useMutation(api.users.updateUser);

  const [expandedUser, setExpandedUser] = useState(null);
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", isAdmin: false });

  if (usersWithStats === undefined) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader className="animate-spin mr-2" />
        <span>Loading superuser dashboard...</span>
      </div>
    );
  }

  const toggleExpand = (userId) => {
    if (expandedUser === userId) {
      setExpandedUser(null);
    } else {
      setExpandedUser(userId);
    }
  };

  const openEditModal = (user) => {
    setEditingUser(user._id);
    setEditForm({
      name: user.name || "",
      email: user.email || "",
      isAdmin: user.isAdmin || user.role === "admin" || false
    });
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    try {
      await updateUser({
        id: editingUser,
        name: editForm.name,
        email: editForm.email,
        isAdmin: editForm.isAdmin,
      });
      toast.success("User updated successfully");
      setEditingUser(null);
    } catch (error) {
      toast.error("Failed to update user");
      console.error(error);
    }
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto">
        <div className="flex items-center gap-3 mb-8">
          <ShieldAlert className="text-error" size={32} />
          <h1 className="text-3xl font-bold">Superuser Dashboard</h1>
        </div>

        <div className="bg-base-200 rounded-lg shadow overflow-x-auto">
          <table className="w-full text-left">
            <thead className="bg-base-300">
              <tr>
                <th className="px-6 py-4 font-semibold text-sm">User</th>
                <th className="px-6 py-4 font-semibold text-sm">Role/Status</th>
                <th className="px-6 py-4 font-semibold text-sm">Joined</th>
                <th className="px-6 py-4 font-semibold text-sm text-center">Novels</th>
                <th className="px-6 py-4 font-semibold text-sm text-center">Chapters</th>
                <th className="px-6 py-4 font-semibold text-sm text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-base-300">
              {usersWithStats.map((u) => (
                <React.Fragment key={u._id}>
                  <tr className="hover:bg-base-300/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-medium">{u.name || "Unnamed User"}</div>
                      <div className="text-xs text-base-content/70">{u.email}</div>
                    </td>
                    <td className="px-6 py-4">
                      {u.role === "superuser" ? (
                        <span className="badge badge-error badge-sm">Superuser</span>
                      ) : u.isAdmin ? (
                        <span className="badge badge-primary badge-sm">Admin</span>
                      ) : (
                        <span className="badge badge-ghost badge-sm">User</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-sm text-base-content/80">
                      {u.joinedAt ? format(new Date(u.joinedAt), "MMM dd, yyyy") : "Unknown"}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="font-mono text-lg">{u.totalNovels}</span>
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className="font-mono text-lg">{u.totalChapters}</span>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => toggleExpand(u._id)}
                          className="btn btn-ghost btn-sm btn-square"
                          title="View Details"
                        >
                          {expandedUser === u._id ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                        </button>
                        <button
                          onClick={() => openEditModal(u)}
                          className="btn btn-ghost btn-sm btn-square text-info"
                          title="Edit User"
                        >
                          <Edit size={18} />
                        </button>
                      </div>
                    </td>
                  </tr>

                  {/* Expandable Row for Details */}
                  {expandedUser === u._id && (
                    <tr className="bg-base-200/50">
                      <td colSpan={6} className="px-6 py-4 border-l-4 border-primary">
                        <div className="pl-4">
                          <h4 className="text-sm font-semibold uppercase tracking-wider text-base-content/70 mb-3">Published Novels</h4>
                          {u.novels.length === 0 ? (
                            <p className="text-sm text-base-content/60 italic">This user hasn't published any novels yet.</p>
                          ) : (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                              {u.novels.map((novel) => (
                                <div key={novel._id} className="flex items-start gap-3 bg-base-100 p-3 rounded border border-base-300">
                                  <div className="bg-base-300 p-2 rounded">
                                    <Book size={20} className="text-primary" />
                                  </div>
                                  <div>
                                    <h5 className="font-medium text-sm line-clamp-1">{novel.title}</h5>
                                    <p className="text-xs text-base-content/70">
                                      {novel.chapterCount} {novel.chapterCount === 1 ? 'chapter' : 'chapters'}
                                    </p>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Modal */}
      {editingUser && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-base-100 rounded-lg max-w-md w-full p-6 shadow-xl relative">
            <h2 className="text-xl font-bold mb-4">Edit User</h2>
            <form onSubmit={handleUpdate}>
              <div className="space-y-4">
                <div>
                  <label className="label">
                    <span className="label-text font-medium">Name</span>
                  </label>
                  <input
                    type="text"
                    className="input input-bordered w-full"
                    value={editForm.name}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label">
                    <span className="label-text font-medium">Email</span>
                  </label>
                  <input
                    type="email"
                    className="input input-bordered w-full"
                    value={editForm.email}
                    onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                  />
                </div>
                <div className="form-control">
                  <label className="label cursor-pointer justify-start gap-3">
                    <span className="label-text font-medium">Admin Access</span> 
                    <input
                      type="checkbox"
                      className="toggle toggle-primary"
                      checked={editForm.isAdmin}
                      onChange={(e) => setEditForm({ ...editForm, isAdmin: e.target.checked })}
                    />
                  </label>
                </div>
              </div>
              <div className="mt-8 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditingUser(null)}
                  className="btn btn-ghost"
                >
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary">
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default SuperuserDashboard;
