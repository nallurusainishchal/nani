"use client";

import React, { createContext, useContext, useState } from "react";
import type { Profile, UserSettings } from "@/types/database";

export interface NotificationItem {
  id: string;
  type: "bill" | "reminder";
  title: string;
  subtitle: string;
  urgency: "overdue" | "today" | "upcoming";
  href: string;
}

interface UserContextValue {
  profile: Profile;
  settings: UserSettings;
  notifications: NotificationItem[];
  setProfile: React.Dispatch<React.SetStateAction<Profile>>;
  setSettings: React.Dispatch<React.SetStateAction<UserSettings>>;
  setNotifications: React.Dispatch<React.SetStateAction<NotificationItem[]>>;
}

const UserContext = createContext<UserContextValue | null>(null);

export function UserProvider({
  initialProfile,
  initialSettings,
  initialNotifications,
  children,
}: {
  initialProfile: Profile;
  initialSettings: UserSettings;
  initialNotifications: NotificationItem[];
  children: React.ReactNode;
}) {
  const [profile, setProfile] = useState<Profile>(initialProfile);
  const [settings, setSettings] = useState<UserSettings>(initialSettings);
  const [notifications, setNotifications] =
    useState<NotificationItem[]>(initialNotifications);

  return (
    <UserContext.Provider
      value={{
        profile,
        settings,
        notifications,
        setProfile,
        setSettings,
        setNotifications,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}

export function useUser() {
  const ctx = useContext(UserContext);
  if (!ctx) {
    throw new Error("useUser must be used within UserProvider");
  }
  return ctx;
}
