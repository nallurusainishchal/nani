"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Archive,
  Database,
  Download,
  FileJson,
  FileSpreadsheet,
  FolderArchive,
  Info,
  RotateCcw,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function BackupClient({
  counts,
}: {
  counts: {
    documents: number;
    trashedDocuments: number;
    expenses: number;
    income: number;
    bills: number;
    notes: number;
    reminders: number;
  };
}) {
  const [downloadingZip, setDownloadingZip] = useState(false);

  async function handleDownloadZip() {
    setDownloadingZip(true);
    try {
      const res = await fetch("/api/export/documents");
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Unable to create documents ZIP");
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `my-life-documents-${new Date().toISOString().slice(0, 10)}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success("Documents archive downloaded");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Download failed");
    } finally {
      setDownloadingZip(false);
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">
          Data Backup & Export
        </h1>
        <p className="text-sm text-muted-foreground">
          Download your records, archive stored documents, and review database
          backup & recovery steps
        </p>
      </div>

      {/* Honest Backup Status Notice */}
      <div className="rounded-2xl border border-primary/30 bg-primary/5 p-4 flex items-start gap-3">
        <Info className="h-5 w-5 text-primary shrink-0 mt-0.5" />
        <div className="text-sm space-y-1">
          <p className="font-semibold">On-Demand Manual Exports</p>
          <p className="text-muted-foreground">
            Downloads below run on demand. Automatic scheduled database backups
            are not enabled inside this app by default — configure Supabase
            Dashboard Backups / Point-in-Time Recovery or a scheduled{" "}
            <code className="font-mono text-xs">pg_dump</code> cron job for
            unattended backups.
          </p>
        </div>
      </div>

      {/* CSV & JSON Exports */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <FileSpreadsheet className="h-4 w-4 text-primary" />
              Export Financial & Bill CSVs
            </CardTitle>
            <CardDescription>
              Spreadsheet-ready CSV exports protected against formula injection
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Button asChild variant="outline" className="w-full justify-between">
              <a href="/api/export?type=expenses">
                <span>Expenses CSV ({counts.expenses} records)</span>
                <Download className="h-4 w-4" />
              </a>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <a href="/api/export?type=income">
                <span>Income CSV ({counts.income} records)</span>
                <Download className="h-4 w-4" />
              </a>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <a href="/api/export?type=bills">
                <span>Bills CSV ({counts.bills} records)</span>
                <Download className="h-4 w-4" />
              </a>
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <a href="/api/export?type=payments">
                <span>Bill Payments History CSV</span>
                <Download className="h-4 w-4" />
              </a>
            </Button>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Archive className="h-4 w-4 text-primary" />
              Full Data & Document Archives
            </CardTitle>
            <CardDescription>
              Download all structured personal data and private stored files
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-2.5">
            <Button asChild className="w-full justify-between">
              <a href="/api/export?type=all_json">
                <span className="flex items-center gap-2">
                  <FileJson className="h-4 w-4" />
                  Export Full Personal Data (JSON)
                </span>
                <Download className="h-4 w-4" />
              </a>
            </Button>
            <Button
              variant="outline"
              className="w-full justify-between"
              onClick={handleDownloadZip}
              disabled={downloadingZip || counts.documents === 0}
            >
              <span className="flex items-center gap-2">
                <FolderArchive className="h-4 w-4" />
                {downloadingZip
                  ? "Packaging ZIP archive..."
                  : `Download Stored Documents ZIP (${counts.documents} files)`}
              </span>
              <Download className="h-4 w-4" />
            </Button>
            <Button asChild variant="outline" className="w-full justify-between">
              <Link href="/documents">
                <span className="flex items-center gap-2">
                  <Trash2 className="h-4 w-4" />
                  Open Recycle Bin ({counts.trashedDocuments} deleted)
                </span>
                <RotateCcw className="h-4 w-4" />
              </Link>
            </Button>
          </CardContent>
        </Card>
      </div>

      {/* Database Backup & Restore Procedures */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Database className="h-4 w-4 text-primary" />
            Database Backup & Restore Procedures
          </CardTitle>
          <CardDescription>
            Long-term recovery instructions for your Supabase PostgreSQL
            database and private Storage bucket
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div className="space-y-1.5">
            <h3 className="font-semibold">1. Supabase PostgreSQL Backup (pg_dump)</h3>
            <p className="text-muted-foreground">
              Copy your direct PostgreSQL connection string from{" "}
              <strong>Supabase Dashboard → Project Settings → Database</strong>{" "}
              and run:
            </p>
            <pre className="overflow-x-auto rounded-xl bg-muted p-3 font-mono text-xs">
{`pg_dump "postgresql://postgres:<PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres" \\
  --schema=public --format=custom --file=mylife_backup.dump`}
            </pre>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold">2. Restoring from a Dump File</h3>
            <p className="text-muted-foreground">
              First apply{" "}
              <code className="font-mono text-xs">
                supabase/migrations/001_initial_schema.sql
              </code>{" "}
              and{" "}
              <code className="font-mono text-xs">002_rls_and_storage.sql</code>{" "}
              on the target database, then restore your data:
            </p>
            <pre className="overflow-x-auto rounded-xl bg-muted p-3 font-mono text-xs">
{`pg_restore --data-only --dbname="postgresql://postgres:<PASSWORD>@db.<PROJECT_REF>.supabase.co:5432/postgres" mylife_backup.dump`}
            </pre>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold">3. Restoring Deleted Documents</h3>
            <p className="text-muted-foreground">
              Documents deleted in Document Drive are moved to the{" "}
              <strong>Recycle Bin</strong> first. Open{" "}
              <Link href="/documents" className="text-primary hover:underline">
                Documents → Recycle Bin
              </Link>{" "}
              and click <strong>Restore</strong> to recover them before
              permanent deletion.
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
