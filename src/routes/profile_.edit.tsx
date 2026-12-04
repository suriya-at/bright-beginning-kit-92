import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import { supabase } from "../lib/supabase";

export const Route = createFileRoute("/profile_/edit")({
  component: EditProfile,
});

function EditProfile() {
  const navigate = useNavigate();

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [avatarUrl, setAvatarUrl] = useState("");
  const [selectedImage, setSelectedImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // Load existing profile
  useEffect(() => {
    async function loadProfile() {
      try {
        const { data: authData, error: authError } =
          await supabase.auth.getUser();

        if (authError || !authData.user) {
          navigate({ to: "/login" });
          return;
        }

        const { data, error } = await supabase
          .from("profiles")
          .select("full_name, phone, avatar_url")
          .eq("id", authData.user.id)
          .single();

        if (error) {
          setError(error.message);
        } else {
          setFullName(data.full_name || "");
          setPhone(data.phone || "");
          setAvatarUrl(data.avatar_url || "");
        }
      } catch (err) {
        console.error(err);
        setError("Unable to load your profile.");
      } finally {
        setLoading(false);
      }
    }

    loadProfile();
  }, [navigate]);

  // Select profile picture
  function handleImageChange(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    if (!file.type.startsWith("image/")) {
      setError("Please select a valid image.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("Image size must be less than 5 MB.");
      return;
    }

    setSelectedImage(file);

    const imagePreview = URL.createObjectURL(file);
    setPreview(imagePreview);
  }

  // Save profile
  async function handleSave(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();

    setSaving(true);
    setError("");
    setSuccess("");

    try {
      const { data: authData, error: authError } =
        await supabase.auth.getUser();

      if (authError || !authData.user) {
        setError("Please log in again.");
        return;
      }

      let newAvatarUrl = avatarUrl;

      // Upload selected image
      if (selectedImage) {
        const fileExtension =
          selectedImage.name.split(".").pop()?.toLowerCase() || "jpg";

        const filePath = `${authData.user.id}/avatar-${Date.now()}.${fileExtension}`;

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(filePath, selectedImage, {
            cacheControl: "3600",
            upsert: true,
          });

        if (uploadError) {
          setError(uploadError.message);
          return;
        }

        const { data: publicUrlData } = supabase.storage
          .from("avatars")
          .getPublicUrl(filePath);

        newAvatarUrl = publicUrlData.publicUrl;
      }

      // Update profile information
      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          phone: phone.trim() || null,
          avatar_url: newAvatarUrl || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", authData.user.id);

      if (updateError) {
        setError(updateError.message);
        return;
      }

      setSuccess("Profile updated successfully!");

      setTimeout(() => {
        navigate({ to: "/profile" });
      }, 1200);
    } catch (err) {
      console.error(err);
      setError("Something went wrong. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main className="p-20 text-center">
        Loading your profile...
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-12">
      <h1 className="text-3xl font-bold">Edit Profile</h1>

      <p className="mt-2 text-muted-foreground">
        Update your GamePrice account information.
      </p>

      <form
        onSubmit={handleSave}
        className="mt-8 space-y-6 rounded-xl border border-border bg-card p-6"
      >
        {/* Profile Picture */}
        <div>
          <label className="mb-3 block text-sm font-medium">
            Profile Picture
          </label>

          <div className="flex items-center gap-5">
            {preview || avatarUrl ? (
              <img
                src={preview || avatarUrl}
                alt="Profile preview"
                className="h-24 w-24 rounded-full border object-cover"
              />
            ) : (
              <div className="flex h-24 w-24 items-center justify-center rounded-full bg-primary text-3xl font-bold text-primary-foreground">
                {fullName.charAt(0).toUpperCase() || "U"}
              </div>
            )}

            <div>
              <label
                htmlFor="avatar"
                className="inline-block cursor-pointer rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-accent"
              >
                Choose Image
              </label>

              <input
                id="avatar"
                type="file"
                accept="image/*"
                onChange={handleImageChange}
                className="hidden"
              />

              <p className="mt-2 text-xs text-muted-foreground">
                JPG, PNG or other image formats. Maximum 5 MB.
              </p>
            </div>
          </div>
        </div>

        {/* Full Name */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Full Name
          </label>

          <input
            type="text"
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            required
            className="w-full rounded-lg border border-border bg-background px-4 py-3"
            placeholder="Enter your name"
          />
        </div>

        {/* Phone */}
        <div>
          <label className="mb-2 block text-sm font-medium">
            Phone Number
          </label>

          <input
            type="tel"
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className="w-full rounded-lg border border-border bg-background px-4 py-3"
            placeholder="Enter your phone number"
          />
        </div>

        {/* Error */}
        {error && (
          <p className="text-sm text-destructive">
            {error}
          </p>
        )}

        {/* Success */}
        {success && (
          <p className="text-sm text-green-500">
            {success}
          </p>
        )}

        {/* Buttons */}
        <div className="flex flex-wrap gap-3">
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-primary px-5 py-3 font-medium text-primary-foreground disabled:opacity-50"
          >
            {saving ? "Saving..." : "Save Changes"}
          </button>

          <Link
            to="/profile"
            className="rounded-lg border border-border px-5 py-3 font-medium hover:bg-accent"
          >
            Cancel
          </Link>
        </div>
      </form>
    </main>
  );
}