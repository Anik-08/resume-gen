"use client";

import { useEffect, useMemo, useState } from "react";

type MeResponse = {
  user: {
    id: string;
    name: string;
    email: string;
    photoUrl?: string;
    settings?: { defaultTemplateId?: string };
  };
};

type ApiError = { error: string; code?: string };

export default function ProfileClient() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [me, setMe] = useState<MeResponse["user"] | null>(null);

  const [name, setName] = useState("");

  const photoUrl = useMemo(() => me?.photoUrl || "", [me]);

  async function loadMe() {
    setErr(null);
    setLoading(true);
    try {
      const res = await fetch("/api/user/me", { cache: "no-store" });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as ApiError | null;
        throw new Error(data?.error || "Failed to load");
      }
      const data = (await res.json()) as MeResponse;
      setMe(data.user);
      setName(data.user.name || "");
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Failed to load profile");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadMe();
  }, []);

  async function saveProfile() {
    if (!me) return;
    setErr(null);
    setSaving(true);
    try {
      const res = await fetch("/api/user/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as ApiError | null;
        throw new Error(data?.error || "Save failed");
      }
      const data = (await res.json()) as MeResponse;
      setMe(data.user);
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function uploadPhoto(file: File) {
    setErr(null);
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/profile/photo", {
        method: "POST",
        body: fd,
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as ApiError | null;
        throw new Error(data?.error || "Upload failed");
      }
      const data = (await res.json()) as { photoUrl: string };
      setMe((prev) => (prev ? { ...prev, photoUrl: data.photoUrl } : prev));
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setUploading(false);
    }
  }

  if (loading) {
    return (
      <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-sm">
        <div className="text-sm text-slate-600">Loading profile…</div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-white border border-slate-200 p-6 shadow-sm">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Profile</h1>
            <p className="mt-1 text-sm text-slate-600">
              Manage your account details.
            </p>
          </div>
        </div>

        {err ? (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {err}
          </div>
        ) : null}

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-3">
          <div className="md:col-span-1">
            <div className="text-sm font-medium text-slate-700">Photo</div>
            <div className="mt-3 flex items-center gap-4">
              <div className="h-16 w-16 overflow-hidden rounded-full bg-slate-100 border border-slate-200">
                {photoUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={photoUrl}
                    alt="Profile"
                    className="h-full w-full object-cover"
                  />
                ) : null}
              </div>
              <label className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-[#C5FF41] text-black text-sm font-medium shadow hover:bg-[#A8D22F] transition-colors cursor-pointer">
                {uploading ? "Uploading…" : "Upload"}
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  disabled={uploading}
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void uploadPhoto(f);
                    e.target.value = "";
                  }}
                />
              </label>
            </div>
            <p className="mt-2 text-xs text-slate-500">
              PNG/JPG recommended.
            </p>
          </div>

          <div className="md:col-span-2">
            <div className="grid grid-cols-1 gap-4">
              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Name
                </label>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#C5FF41]"
                  placeholder="Your name"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-slate-700">
                  Email
                </label>
                <input
                  value={me?.email || ""}
                  readOnly
                  className="mt-2 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                />
              </div>

              <div className="flex items-center justify-end">
                <button
                  onClick={() => void saveProfile()}
                  disabled={saving || !me}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-lg bg-black text-white text-sm font-medium shadow hover:bg-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
                >
                  {saving ? "Saving…" : "Save"}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <button
        onClick={() => void loadMe()}
        className="text-sm font-medium text-slate-700 hover:text-black"
      >
        Reload
      </button>
    </div>
  );
}
