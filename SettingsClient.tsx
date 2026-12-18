"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useTheme } from "next-themes";
import {
  Archive,
  Bell,
  Eye,
  EyeOff,
  KeyRound,
  LogOut,
  Palette,
  Save,
  User,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { useUser } from "@/components/providers/UserContext";
import { CURRENCY_OPTIONS, DATE_FORMAT_OPTIONS } from "@/lib/constants";
import { changePasswordSchema } from "@/lib/validations";
import type { DateFormatOption, ThemeOption } from "@/types/database";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";

export function SettingsClient() {
  const router = useRouter();
  const { setTheme } = useTheme();
  const { profile, settings, setProfile, setSettings } = useUser();

  // Profile state
  const [fullName, setFullName] = useState(profile.full_name || "");
  const [phone, setPhone] = useState(profile.phone || "");
  const [savingProfile, setSavingProfile] = useState(false);

  // Preferences state
  const [currencyCode, setCurrencyCode] = useState(settings.currency_code || "INR");
  const [dateFormat, setDateFormat] = useState<DateFormatOption>(
    settings.date_format || "DD-MM-YYYY"
  );
  const [themePref, setThemePref] = useState<ThemeOption>(
    settings.theme || "system"
  );
  const [openingBalance, setOpeningBalance] = useState(
    String(settings.opening_balance ?? 0)
  );
  const [inAppNotifs, setInAppNotifs] = useState(
    settings.in_app_notifications ?? true
  );
  const [browserNotifs, setBrowserNotifs] = useState(
    settings.browser_notifications ?? false
  );
  const [savingPrefs, setSavingPrefs] = useState(false);

  // Change Password state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPasswords, setShowPasswords] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          profile: { full_name: fullName, phone },
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to update profile");
      if (body.profile) setProfile(body.profile);
      toast.success("Profile updated");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleToggleBrowserNotifs(checked: boolean) {
    if (!checked) {
      setBrowserNotifs(false);
      return;
    }
    if (typeof window === "undefined" || !("Notification" in window)) {
      toast.error("This browser does not support desktop notifications.");
      return;
    }
    if (Notification.permission === "granted") {
      setBrowserNotifs(true);
      toast.success("Browser notifications enabled");
      return;
    }
    if (Notification.permission === "denied") {
      toast.error(
        "Browser notification permission was denied. Enable it in your browser site settings."
      );
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === "granted") {
      setBrowserNotifs(true);
      new Notification("MY LIFE Notifications Active", {
        body: "You will now receive browser alerts when permitted.",
      });
    } else {
      setBrowserNotifs(false);
      toast.info("Notification permission was not granted.");
    }
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    const chosenCurrency =
      CURRENCY_OPTIONS.find((c) => c.code === currencyCode) ||
      CURRENCY_OPTIONS[0];
    try {
      const res = await fetch("/api/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          settings: {
            currency_code: chosenCurrency.code,
            currency_symbol: chosenCurrency.symbol,
            date_format: dateFormat,
            theme: themePref,
            opening_balance: Number(openingBalance),
            in_app_notifications: inAppNotifs,
            browser_notifications: browserNotifs,
          },
        }),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to save preferences");
      if (body.settings) setSettings(body.settings);
      setTheme(themePref);
      toast.success("Preferences saved");
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSavingPrefs(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    const parsed = changePasswordSchema.safeParse({
      currentPassword,
      newPassword,
      confirmPassword,
    });
    if (!parsed.success) {
      toast.error(parsed.error.errors[0]?.message || "Invalid password");
      return;
    }

    setChangingPassword(true);
    try {
      const res = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(parsed.data),
      });
      const body = await res.json();
      if (!res.ok) throw new Error(body.error || "Failed to change password");

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      toast.success("Password updated successfully");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to change password"
      );
    } finally {
      setChangingPassword(false);
    }
  }

  async function handleSignOut() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Settings & Personalization
        </h1>
        <p className="text-sm text-muted-foreground">
          Manage your profile, currency, date format, theme, notifications, and
          account security
        </p>
      </div>

      {/* Profile Details */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <User className="h-4 w-4 text-primary" />
            Profile Details
          </CardTitle>
          <CardDescription>
            Personalize how MY LIFE greets and identifies your private account
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="set-name">Full Name</Label>
                <Input
                  id="set-name"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="set-email">Email Address</Label>
                <Input id="set-email" value={profile.email} disabled />
              </div>
              <div className="space-y-2">
                <Label htmlFor="set-phone">Phone (Optional)</Label>
                <Input
                  id="set-phone"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 ..."
                />
              </div>
            </div>
            <Button type="submit" disabled={savingProfile}>
              <Save className="h-4 w-4" />
              {savingProfile ? "Saving..." : "Save Profile"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Personalization, Currency, Date, Opening Balance & Notifications */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Palette className="h-4 w-4 text-primary" />
            Display, Currency & Notifications
          </CardTitle>
          <CardDescription>
            Default currency is Indian Rupee (₹) and default date format is
            DD-MM-YYYY
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSavePreferences} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Currency</Label>
                <Select value={currencyCode} onValueChange={setCurrencyCode}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CURRENCY_OPTIONS.map((c) => (
                      <SelectItem key={c.code} value={c.code}>
                        {c.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Date Format</Label>
                <Select
                  value={dateFormat}
                  onValueChange={(v) => setDateFormat(v as DateFormatOption)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {DATE_FORMAT_OPTIONS.map((d) => (
                      <SelectItem key={d.value} value={d.value}>
                        {d.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Appearance Theme</Label>
                <Select
                  value={themePref}
                  onValueChange={(v) => setThemePref(v as ThemeOption)}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="light">Light Mode</SelectItem>
                    <SelectItem value="dark">Dark Mode</SelectItem>
                    <SelectItem value="system">System Default</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="set-opening" className="flex items-center gap-1.5">
                  <Wallet className="h-3.5 w-3.5 text-muted-foreground" />
                  Opening Balance
                </Label>
                <Input
                  id="set-opening"
                  type="number"
                  step="0.01"
                  value={openingBalance}
                  onChange={(e) => setOpeningBalance(e.target.value)}
                />
              </div>
            </div>

            <div className="space-y-3 pt-2 border-t">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium flex items-center gap-2">
                    <Bell className="h-4 w-4 text-primary" />
                    In-App Alerts
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Show due bills and upcoming reminders in the header bell menu
                  </p>
                </div>
                <Switch
                  checked={inAppNotifs}
                  onCheckedChange={setInAppNotifs}
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <p className="text-sm font-medium">Browser Notifications</p>
                  <p className="text-xs text-muted-foreground">
                    Only triggers desktop alerts when browser permission is explicitly granted
                  </p>
                </div>
                <Switch
                  checked={browserNotifs}
                  onCheckedChange={handleToggleBrowserNotifs}
                />
              </div>
            </div>

            <Button type="submit" disabled={savingPrefs}>
              <Save className="h-4 w-4" />
              {savingPrefs ? "Saving..." : "Save Preferences"}
            </Button>
          </form>
        </CardContent>
      </Card>

      {/* Change Password */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <KeyRound className="h-4 w-4 text-primary" />
            Change Password
          </CardTitle>
          <CardDescription>
            Verify your current password and set a strong new password (8+ characters with letters & numbers)
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleChangePassword} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label htmlFor="set-curr-pw">Current Password</Label>
                <Input
                  id="set-curr-pw"
                  type={showPasswords ? "text" : "password"}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="set-new-pw">New Password</Label>
                <Input
                  id="set-new-pw"
                  type={showPasswords ? "text" : "password"}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="8+ chars, letters & numbers"
                  required
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="set-conf-pw">Confirm New Password</Label>
                <Input
                  id="set-conf-pw"
                  type={showPasswords ? "text" : "password"}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  required
                />
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <Button type="submit" variant="outline" disabled={changingPassword}>
                {changingPassword ? "Updating..." : "Update Password"}
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => setShowPasswords((p) => !p)}
              >
                {showPasswords ? (
                  <>
                    <EyeOff className="h-4 w-4" /> Hide passwords
                  </>
                ) : (
                  <>
                    <Eye className="h-4 w-4" /> Show passwords
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Data Export & Account Management */}
      <Card>
        <CardHeader>
          <CardTitle>Data Export & Account</CardTitle>
          <CardDescription>
            Download your personal records or manage your active session
          </CardDescription>
        </CardHeader>
        <CardContent className="flex flex-wrap items-center justify-between gap-3">
          <Button asChild variant="outline">
            <Link href="/backup">
              <Archive className="h-4 w-4" />
              Open Data Backup & Export Center
            </Link>
          </Button>
          <Button variant="destructive" onClick={handleSignOut}>
            <LogOut className="h-4 w-4" />
            Sign Out of MY LIFE
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
