"use client";

import React, { useState } from "react";
import { Check, Copy, Database, KeyRound, RefreshCw, Sparkles, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

const ENV_TEMPLATE = `NEXT_PUBLIC_SUPABASE_URL=https://your-project-id.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-supabase-anon-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
SUPABASE_STORAGE_BUCKET=mylife-private`;

export function SetupHelperClient({
  schemaSql,
  rlsSql,
}: {
  schemaSql: string;
  rlsSql: string;
}) {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  async function handleCopy(key: string, text: string, label: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      toast.success(`${label} copied to clipboard`);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      toast.error("Unable to copy automatically — please copy from the file.");
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-background via-background to-primary/5 p-4 sm:p-6">
      <div className="w-full max-w-2xl space-y-6 animate-fade-in">
        <div className="text-center space-y-2">
          <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-primary text-primary-foreground shadow-lg shadow-primary/25">
            <Sparkles className="h-7 w-7" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight">
            MY LIFE — Connect Your Supabase Project
          </h1>
          <p className="text-sm text-muted-foreground">
            Your application is running on localhost. Add your Supabase project
            credentials to unlock authentication, database storage, and your
            private Document Drive.
          </p>
        </div>

        <Card className="border-border/60 shadow-xl">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <AlertTriangle className="h-5 w-5 text-amber-500" />
              Final Configuration Needed (.env.local + SQL Migrations)
            </CardTitle>
            <CardDescription>
              Complete these 3 steps once to launch your private MY LIFE workspace.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="rounded-xl border bg-muted/40 p-4 space-y-3">
              <div className="font-semibold flex items-center gap-2">
                <Database className="h-4 w-4 text-primary" />
                1. Run the 2 SQL migrations in Supabase SQL Editor
              </div>
              <p className="text-muted-foreground">
                Create a free project at{" "}
                <a
                  href="https://supabase.com"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-primary font-medium hover:underline"
                >
                  supabase.com
                </a>
                , open <strong>SQL Editor</strong>, and run these two scripts in
                order:
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    handleCopy("sql1", schemaSql, "001_initial_schema.sql")
                  }
                >
                  {copiedKey === "sql1" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy 001_initial_schema.sql
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() =>
                    handleCopy("sql2", rlsSql, "002_rls_and_storage.sql")
                  }
                >
                  {copiedKey === "sql2" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy 002_rls_and_storage.sql
                </Button>
              </div>
            </div>

            <div className="rounded-xl border bg-muted/40 p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-semibold flex items-center gap-2">
                  <KeyRound className="h-4 w-4 text-primary" />
                  2. Create <code className="font-mono text-xs">.env.local</code>{" "}
                  in the project root
                </span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  onClick={() =>
                    handleCopy("env", ENV_TEMPLATE, ".env.local template")
                  }
                >
                  {copiedKey === "env" ? (
                    <Check className="h-3.5 w-3.5 text-emerald-500" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  Copy template
                </Button>
              </div>
              <pre className="overflow-x-auto rounded-lg bg-background p-3 font-mono text-xs border">
                {ENV_TEMPLATE}
              </pre>
              <p className="text-xs text-muted-foreground">
                Find your URL and <code className="font-mono">anon public</code>{" "}
                key in{" "}
                <strong>Supabase Dashboard → Project Settings → API</strong>.
              </p>
            </div>

            <div className="rounded-xl border bg-muted/40 p-4 space-y-2">
              <div className="font-semibold">
                3. Restart the dev server & open /register
              </div>
              <p className="text-muted-foreground">
                After saving <code className="font-mono text-xs">.env.local</code>,
                restart <code className="font-mono text-xs">npm run dev</code>{" "}
                (or <code className="font-mono text-xs">npm.cmd run dev</code>)
                and reload this page.
              </p>
              <Button
                type="button"
                size="sm"
                onClick={() => window.location.assign("/")}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Check Connection
              </Button>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
