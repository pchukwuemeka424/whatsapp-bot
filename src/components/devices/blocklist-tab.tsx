"use client";

import { useCallback, useEffect, useState } from "react";
import { ShieldCheck, ShieldOff, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { EmptyState, ExportButton } from "@/components/page-parts";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { formatDate } from "@/lib/format";
import type { BlocklistEntryDTO } from "@/lib/types";

export function BlocklistTab({ deviceId }: { deviceId: string }) {
  const url = `/api/devices/${deviceId}/blocklist`;
  const [entries, setEntries] = useState<BlocklistEntryDTO[] | null>(null);
  const [blockForm, setBlockForm] = useState({ phoneNumber: "", contactName: "", reason: "" });
  const [excludeForm, setExcludeForm] = useState({ phoneNumber: "", contactName: "", reason: "" });
  const [blocking, setBlocking] = useState(false);
  const [excluding, setExcluding] = useState(false);
  const [csv, setCsv] = useState("");
  const [preview, setPreview] = useState<{
    valid: { phoneNumber: string; contactName: string | null; reason: string | null }[];
    invalid: { line: number; value: string; error: string }[];
  } | null>(null);
  const [selected, setSelected] = useState<string[]>([]);

  const load = useCallback(() => {
    apiFetch<{ entries: BlocklistEntryDTO[] }>(url)
      .then((data) => setEntries(data.entries))
      .catch((error) => toast.error(errorMessage(error)));
  }, [url]);

  useEffect(load, [load]);

  async function add(event: React.FormEvent, isExcluded: boolean) {
    event.preventDefault();
    const form = isExcluded ? excludeForm : blockForm;
    const setBusy = isExcluded ? setExcluding : setBlocking;
    const clear = isExcluded ? setExcludeForm : setBlockForm;
    setBusy(true);
    try {
      await apiFetch(url, { body: { ...form, isExcluded } });
      clear({ phoneNumber: "", contactName: "", reason: "" });
      toast.success(isExcluded ? "Contact excluded from blocklist" : "Contact blocked");
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function toggleExclude(entry: BlocklistEntryDTO) {
    const next = !entry.isExcluded;
    try {
      await apiFetch(`${url}/${entry.id}`, { method: "PATCH", body: { isExcluded: next } });
      toast.success(next ? "Contact excluded from blocklist" : "Contact blocked again");
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`${url}/${id}`, { method: "DELETE" });
      toast.success("Contact removed from blocklist");
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function previewImport() {
    try {
      const data = await apiFetch<{
        valid: { phoneNumber: string; contactName: string | null; reason: string | null }[];
        invalid: { line: number; value: string; error: string }[];
      }>(`/api/devices/${deviceId}/blocklist/import`, { body: { csv, commit: false } });
      setPreview(data);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function commitImport() {
    try {
      const data = await apiFetch<{ imported: number }>(`/api/devices/${deviceId}/blocklist/import`, {
        body: { csv, commit: true },
      });
      toast.success(`Imported ${data.imported} contacts`);
      setCsv("");
      setPreview(null);
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function bulkRemove() {
    try {
      await apiFetch(`/api/devices/${deviceId}/blocklist/bulk`, { body: { ids: selected } });
      toast.success("Selected contacts removed");
      setSelected([]);
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const blocked = entries?.filter((entry) => !entry.isExcluded) ?? [];
  const excluded = entries?.filter((entry) => entry.isExcluded) ?? [];

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap gap-2">
        <ExportButton href={`/api/export?type=blocklist&deviceId=${deviceId}`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Block a contact</CardTitle>
            <CardDescription>Messages from blocked numbers are ignored and not logged.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(event) => add(event, false)} className="grid gap-3">
              <div className="grid gap-2">
                <Label htmlFor="bl-phone">Phone number</Label>
                <Input
                  id="bl-phone"
                  placeholder="e.g. 15551234567"
                  value={blockForm.phoneNumber}
                  onChange={(e) => setBlockForm({ ...blockForm, phoneNumber: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bl-name">Contact name (optional)</Label>
                <Input id="bl-name" value={blockForm.contactName} onChange={(e) => setBlockForm({ ...blockForm, contactName: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="bl-reason">Reason (optional)</Label>
                <Input id="bl-reason" value={blockForm.reason} onChange={(e) => setBlockForm({ ...blockForm, reason: e.target.value })} />
              </div>
              <Button type="submit" disabled={blocking}>
                {blocking ? "Blocking..." : "Block contact"}
              </Button>
            </form>
          </CardContent>
        </Card>

        <Card className="h-fit">
          <CardHeader>
            <CardTitle>Exclude a contact</CardTitle>
            <CardDescription>Allowed contacts skip the blocklist even if the number was blocked before.</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(event) => add(event, true)} className="grid gap-3">
              <div className="grid gap-2">
                <Label htmlFor="ex-phone">Phone number</Label>
                <Input
                  id="ex-phone"
                  placeholder="e.g. 15551234567"
                  value={excludeForm.phoneNumber}
                  onChange={(e) => setExcludeForm({ ...excludeForm, phoneNumber: e.target.value })}
                  required
                />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ex-name">Contact name (optional)</Label>
                <Input id="ex-name" value={excludeForm.contactName} onChange={(e) => setExcludeForm({ ...excludeForm, contactName: e.target.value })} />
              </div>
              <div className="grid gap-2">
                <Label htmlFor="ex-reason">Reason (optional)</Label>
                <Input id="ex-reason" value={excludeForm.reason} onChange={(e) => setExcludeForm({ ...excludeForm, reason: e.target.value })} />
              </div>
              <Button type="submit" disabled={excluding}>
                {excluding ? "Saving..." : "Exclude from blocklist"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Import CSV</CardTitle>
          <CardDescription>Columns: phone, name, reason. A header row is optional.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-3">
          <Textarea value={csv} onChange={(e) => setCsv(e.target.value)} rows={5} placeholder={"15551234567,Alex,Spam\n15557654321,Sam,"} />
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={previewImport} disabled={!csv.trim()}>
              Preview
            </Button>
            <Button type="button" onClick={commitImport} disabled={!preview || preview.valid.length === 0}>
              Import {preview ? preview.valid.length : ""} valid rows
            </Button>
          </div>
          {preview && (
            <div className="grid gap-2 text-sm">
              <p>
                {preview.valid.length} valid, {preview.invalid.length} invalid
              </p>
              {preview.invalid.slice(0, 5).map((row) => (
                <p key={row.line} className="text-destructive">
                  Line {row.line}: {row.value || "(empty)"} — {row.error}
                </p>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {selected.length > 0 && (
        <ConfirmButton
          variant="destructive"
          title={`Remove ${selected.length} contacts?`}
          description="They will no longer be blocked or excluded."
          confirmLabel="Remove selected"
          onConfirm={bulkRemove}
        >
          Remove {selected.length} selected
        </ConfirmButton>
      )}

      <Card>
        <CardHeader>
          <CardTitle>Blocked contacts</CardTitle>
        </CardHeader>
        <CardContent>
          <ContactTable
            empty="No blocked contacts."
            entries={entries === null ? null : blocked}
            actionLabel="Exclude"
            selected={selected}
            onSelected={setSelected}
            onAction={toggleExclude}
            onRemove={remove}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Excluded contacts</CardTitle>
        </CardHeader>
        <CardContent>
          <ContactTable
            empty="No excluded contacts."
            entries={entries === null ? null : excluded}
            actionLabel="Block"
            selected={selected}
            onSelected={setSelected}
            onAction={toggleExclude}
            onRemove={remove}
          />
        </CardContent>
      </Card>
    </div>
  );
}

function ContactTable({
  entries,
  empty,
  actionLabel,
  selected,
  onSelected,
  onAction,
  onRemove,
}: {
  entries: BlocklistEntryDTO[] | null;
  empty: string;
  actionLabel: "Exclude" | "Block";
  selected: string[];
  onSelected: (ids: string[]) => void;
  onAction: (entry: BlocklistEntryDTO) => void;
  onRemove: (id: string) => void;
}) {
  if (entries === null) return <p className="text-sm text-muted-foreground">Loading...</p>;
  if (entries.length === 0) return <EmptyState>{empty}</EmptyState>;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead className="w-8" />
          <TableHead>Number</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Reason</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Added</TableHead>
          <TableHead className="text-right">Actions</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {entries.map((entry) => (
          <TableRow key={entry.id}>
            <TableCell>
              <Checkbox
                checked={selected.includes(entry.id)}
                onCheckedChange={(checked) =>
                  onSelected(checked === true ? [...selected, entry.id] : selected.filter((id) => id !== entry.id))
                }
                aria-label={`Select ${entry.phoneNumber}`}
              />
            </TableCell>
            <TableCell className="font-mono">+{entry.phoneNumber}</TableCell>
            <TableCell>{entry.contactName ?? "—"}</TableCell>
            <TableCell className="max-w-48 truncate">{entry.reason ?? "—"}</TableCell>
            <TableCell>
              {entry.isExcluded ? <Badge variant="outline">Excluded</Badge> : <Badge variant="destructive">Blocked</Badge>}
            </TableCell>
            <TableCell className="text-muted-foreground">{formatDate(entry.createdAt)}</TableCell>
            <TableCell className="text-right whitespace-nowrap">
              <Button variant="ghost" size="sm" onClick={() => onAction(entry)}>
                {actionLabel === "Exclude" ? <ShieldCheck className="size-4" /> : <ShieldOff className="size-4" />}
                {actionLabel}
              </Button>
              <ConfirmButton
                variant="ghost"
                size="icon-sm"
                aria-label="Remove"
                title="Remove this contact?"
                description="The number will no longer be on this list."
                confirmLabel="Remove"
                onConfirm={() => onRemove(entry.id)}
              >
                <Trash2 />
              </ConfirmButton>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
