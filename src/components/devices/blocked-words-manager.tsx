"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Ban, FlaskConical, Pencil, Play, Search, Shield, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { FilterSelect } from "@/components/filter-select";
import { EmptyState } from "@/components/page-parts";
import { ActionBadge } from "@/components/status-badge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/client/api";
import type { BlockedWordDTO, FilterAction, FilterResultDTO } from "@/lib/types";
import { cn } from "@/lib/utils";

interface WordForm {
  word: string;
  action: FilterAction;
  exactMatch: boolean;
  caseSensitive: boolean;
  replacementText: string;
}

const EMPTY: WordForm = { word: "", action: "block", exactMatch: false, caseSensitive: false, replacementText: "" };
const PANEL = "rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]";

export function WordFields({ form, onChange }: { form: WordForm; onChange: (form: WordForm) => void }) {
  return (
    <>
      <div className="grid gap-2">
        <Label htmlFor="bw-word">Word or phrase</Label>
        <Input id="bw-word" value={form.word} onChange={(e) => onChange({ ...form, word: e.target.value })} required maxLength={255} />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="bw-action">Action</Label>
        <FilterSelect
          value={form.action}
          onChange={(value) => onChange({ ...form, action: (value || "block") as FilterAction })}
          placeholder="Choose action"
          allowEmpty={false}
          options={[
            { value: "block", label: "Block the message and notify sender" },
            { value: "warn", label: "Allow, but warn the sender" },
            { value: "replace", label: "Censor the word in logs" },
          ]}
        />
      </div>
      {form.action === "replace" && (
        <div className="grid gap-2">
          <Label htmlFor="bw-replacement">Replacement text</Label>
          <Input
            id="bw-replacement"
            placeholder="[CENSORED]"
            value={form.replacementText}
            onChange={(e) => onChange({ ...form, replacementText: e.target.value })}
          />
        </div>
      )}
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <Checkbox checked={form.exactMatch} onCheckedChange={(checked) => onChange({ ...form, exactMatch: checked === true })} />
          Whole word only
        </label>
        <label className="flex items-center gap-2">
          <Checkbox checked={form.caseSensitive} onCheckedChange={(checked) => onChange({ ...form, caseSensitive: checked === true })} />
          Case sensitive
        </label>
      </div>
    </>
  );
}

function FilterResult({ result }: { result: FilterResultDTO }) {
  return (
    <div className="mt-4 grid gap-2 rounded-lg border p-3 text-sm">
      <div className="flex items-center gap-2">
        Result:
        {result.blocked ? (
          <ActionBadge action="blocked" />
        ) : result.violations.length ? (
          <ActionBadge action={result.warnings.length ? "warned" : "filtered"} />
        ) : (
          <Badge variant="secondary">Allowed</Badge>
        )}
      </div>
      {result.violations.length > 0 && (
        <div>Matched: {result.violations.map((v) => `"${v.word}" (${v.action})`).join(", ")}</div>
      )}
      {!result.blocked && result.replacements.length > 0 && (
        <div className="break-words">
          Logged as: <span className="font-mono">{result.processedText}</span>
        </div>
      )}
    </div>
  );
}

function FilterTester({
  testUrl,
  extraBody,
  appearance = "default",
}: {
  testUrl: string;
  extraBody?: Record<string, unknown>;
  appearance?: "default" | "device";
}) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<FilterResultDTO | null>(null);

  async function run(event: React.FormEvent) {
    event.preventDefault();
    try {
      const data = await apiFetch<{ result: FilterResultDTO }>(testUrl, { body: { text, ...extraBody } });
      setResult(data.result);
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  if (appearance === "device") {
    return (
      <section className={PANEL}>
        <div className="flex items-start gap-2 px-5 pt-4 pb-3">
          <FlaskConical className="mt-0.5 size-4 text-primary" />
          <div>
            <h2 className="text-base font-semibold">Test Filters</h2>
            <p className="mt-0.5 text-sm text-muted-foreground">Check how a message would be handled by the current rules.</p>
          </div>
        </div>
        <form onSubmit={run} className="grid gap-3 px-5 pb-5">
          <Textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="Type a sample message..."
            rows={4}
            className="min-h-24 rounded-xl"
          />
          <Button
            type="submit"
            disabled={!text.trim()}
            className="h-10 rounded-xl bg-sky-100 text-primary hover:bg-sky-200 dark:bg-sky-500/15 dark:hover:bg-sky-500/25"
          >
            <Play className="size-3.5" />
            Run Test
          </Button>
          {result && <FilterResult result={result} />}
        </form>
      </section>
    );
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Test filters</CardTitle>
        <CardDescription>Check how a message would be handled by the current rules.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={run} className="grid gap-3">
          <Textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Type a sample message..." rows={3} />
          <Button type="submit" variant="outline" disabled={!text.trim()}>
            Run test
          </Button>
        </form>
        {result && <FilterResult result={result} />}
      </CardContent>
    </Card>
  );
}

export function BlockedWordsManager({
  listUrl,
  createUrl = listUrl,
  itemBaseUrl,
  testUrl,
  showGlobal = false,
  appearance = "default",
}: {
  listUrl: string;
  createUrl?: string;
  /** Rule URLs are `${itemBaseUrl}/${id}`; a string so server pages can pass it. */
  itemBaseUrl: string;
  testUrl: string;
  showGlobal?: boolean;
  appearance?: "default" | "device";
}) {
  const [words, setWords] = useState<BlockedWordDTO[] | null>(null);
  const [globalWords, setGlobalWords] = useState<BlockedWordDTO[]>([]);
  const [form, setForm] = useState<WordForm>(EMPTY);
  const [editing, setEditing] = useState<(WordForm & { id: string }) | null>(null);
  const [busy, setBusy] = useState(false);
  const [query, setQuery] = useState("");

  const load = useCallback(() => {
    apiFetch<{ words?: BlockedWordDTO[]; items?: BlockedWordDTO[]; globalWords?: BlockedWordDTO[] }>(listUrl)
      .then((data) => {
        setWords(data.words ?? data.items ?? []);
        setGlobalWords(data.globalWords ?? []);
      })
      .catch((error) => toast.error(errorMessage(error)));
  }, [listUrl]);

  useEffect(load, [load]);

  const filteredWords = useMemo(() => {
    if (!words) return null;
    const q = query.trim().toLowerCase();
    if (!q) return words;
    return words.filter((word) => word.word.toLowerCase().includes(q));
  }, [words, query]);

  async function add(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await apiFetch(createUrl, { body: form });
      setForm(EMPTY);
      toast.success("Blocked word added");
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault();
    if (!editing) return;
    const { id, ...body } = editing;
    try {
      await apiFetch(`${itemBaseUrl}/${id}`, { method: "PATCH", body });
      setEditing(null);
      toast.success("Blocked word updated");
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`${itemBaseUrl}/${id}`, { method: "DELETE" });
      toast.success("Blocked word removed");
      load();
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  const editDialog = (
    <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Edit blocked word</DialogTitle>
        </DialogHeader>
        {editing && (
          <form onSubmit={saveEdit} className="grid gap-3">
            <WordFields form={editing} onChange={(f) => setEditing({ ...f, id: editing.id })} />
            <Button type="submit">Save changes</Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );

  if (appearance === "device") {
    return (
      <div className="grid gap-4 xl:grid-cols-[minmax(260px,340px)_minmax(0,1fr)]">
        <div className="grid h-fit gap-4">
          <section className={PANEL}>
            <div className="flex items-start gap-2 px-5 pt-4 pb-3">
              <Ban className="mt-0.5 size-4 text-primary" />
              <div>
                <h2 className="text-base font-semibold">Add Blocked Word</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Block messages that contain specific words or phrases.</p>
              </div>
            </div>
            <form onSubmit={add} className="flex flex-col gap-2 px-5 pb-5 sm:flex-row">
              <Input
                value={form.word}
                onChange={(e) => setForm({ ...form, word: e.target.value })}
                placeholder="Enter a word or phrase (e.g. money)"
                required
                maxLength={255}
                className="h-10 rounded-xl"
              />
              <Button type="submit" disabled={busy || !form.word.trim()} className="h-10 shrink-0 rounded-xl px-4">
                {busy ? "Adding..." : "Add Word"}
              </Button>
            </form>
          </section>
          <FilterTester testUrl={testUrl} appearance="device" />
        </div>
        <div className="grid h-fit gap-4">
          <section className={PANEL}>
            <div className="flex flex-col gap-3 px-5 pt-4 pb-3 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-2">
                <Shield className="mt-0.5 size-4 text-primary" />
                <div>
                  <h2 className="text-base font-semibold">Blocked Words & Rules</h2>
                  <p className="mt-0.5 text-sm text-muted-foreground">
                    Messages containing these words will be blocked based on your rules.
                  </p>
                </div>
              </div>
              <label className="relative block w-full sm:w-52">
                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search word..."
                  className="h-9 rounded-full pl-8"
                  aria-label="Search blocked words"
                />
              </label>
            </div>
            <div className="px-2 pb-3">
              {filteredWords === null ? (
                <p className="px-3 py-6 text-sm text-muted-foreground">Loading...</p>
              ) : filteredWords.length === 0 ? (
                <EmptyState className="mx-3 mb-2">{query ? "No words match that search." : "No blocked words yet."}</EmptyState>
              ) : (
                <WordsTable
                  words={filteredWords}
                  appearance="device"
                  onEdit={(w) => setEditing({ ...toForm(w), id: w.id })}
                  onDelete={remove}
                />
              )}
            </div>
          </section>
          {showGlobal && globalWords.length > 0 && (
            <section className={PANEL}>
              <div className="px-5 pt-4 pb-3">
                <h2 className="text-base font-semibold">Global rules</h2>
                <p className="mt-0.5 text-sm text-muted-foreground">Set by administrators and applied to every device.</p>
              </div>
              <div className="px-2 pb-3">
                <WordsTable words={globalWords} appearance="device" />
              </div>
            </section>
          )}
        </div>
        {editDialog}
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_1fr]">
      <div className="grid h-fit gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Add blocked word</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={add} className="grid gap-3">
              <WordFields form={form} onChange={setForm} />
              <Button type="submit" disabled={busy || !form.word.trim()}>
                {busy ? "Adding..." : "Add word"}
              </Button>
            </form>
          </CardContent>
        </Card>
        <FilterTester testUrl={testUrl} />
      </div>
      <div className="grid h-fit gap-4">
        <Card>
          <CardHeader>
            <CardTitle>Rules</CardTitle>
            <CardDescription>A block rule takes priority over warnings and replacements.</CardDescription>
          </CardHeader>
          <CardContent>
            {words === null ? (
              <p className="text-sm text-muted-foreground">Loading...</p>
            ) : words.length === 0 ? (
              <EmptyState>No blocked words yet.</EmptyState>
            ) : (
              <WordsTable words={words} onEdit={(w) => setEditing({ ...toForm(w), id: w.id })} onDelete={remove} />
            )}
          </CardContent>
        </Card>
        {showGlobal && globalWords.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Global rules</CardTitle>
              <CardDescription>Set by administrators and applied to every device.</CardDescription>
            </CardHeader>
            <CardContent>
              <WordsTable words={globalWords} />
            </CardContent>
          </Card>
        )}
      </div>
      {editDialog}
    </div>
  );
}

function toForm(word: BlockedWordDTO): WordForm {
  return {
    word: word.word,
    action: word.action,
    exactMatch: word.exactMatch,
    caseSensitive: word.caseSensitive,
    replacementText: word.replacementText ?? "",
  };
}

function matchTypeLabel(word: BlockedWordDTO) {
  if (word.exactMatch) return "Whole Word";
  return "Contains";
}

function ActionPill({ action }: { action: FilterAction }) {
  const styles: Record<FilterAction, string> = {
    block: "bg-red-50 text-red-600 dark:bg-red-500/15 dark:text-red-400",
    warn: "bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-400",
    replace: "bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-400",
  };
  const labels: Record<FilterAction, string> = { block: "Block", warn: "Warn", replace: "Replace" };
  return <span className={cn("inline-flex rounded-md px-2 py-0.5 text-xs font-medium", styles[action])}>{labels[action]}</span>;
}

export function WordsTable({
  words,
  onEdit,
  onDelete,
  showOwner = false,
  appearance = "default",
}: {
  words: BlockedWordDTO[];
  onEdit?: (word: BlockedWordDTO) => void;
  onDelete?: (id: string) => void;
  showOwner?: boolean;
  appearance?: "default" | "device";
}) {
  if (appearance === "device") {
    return (
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            <TableHead className="px-3 text-muted-foreground">Word / Phrase</TableHead>
            <TableHead className="px-3 text-muted-foreground">Action</TableHead>
            <TableHead className="px-3 text-muted-foreground">Match Type</TableHead>
            <TableHead className="px-3 text-muted-foreground">Status</TableHead>
            {showOwner && <TableHead className="px-3 text-muted-foreground">Scope</TableHead>}
            {(onEdit || onDelete) && <TableHead className="px-3 text-right text-muted-foreground">Actions</TableHead>}
          </TableRow>
        </TableHeader>
        <TableBody>
          {words.map((word) => (
            <TableRow key={word.id}>
              <TableCell className="px-3 font-medium">{word.word}</TableCell>
              <TableCell className="px-3">
                <ActionPill action={word.action} />
                {word.action === "replace" && (
                  <span className="ml-2 text-xs text-muted-foreground">→ {word.replacementText || "[CENSORED]"}</span>
                )}
              </TableCell>
              <TableCell className="px-3 text-muted-foreground">{matchTypeLabel(word)}</TableCell>
              <TableCell className="px-3">
                <span className="inline-flex items-center gap-1.5 text-sm text-emerald-600">
                  <span className="size-1.5 rounded-full bg-emerald-500" />
                  Active
                </span>
              </TableCell>
              {showOwner && (
                <TableCell className="px-3 text-xs">
                  {word.deviceId ? `${word.deviceName ?? "Device"} (${word.ownerUsername ?? "?"})` : <Badge variant="outline">Global</Badge>}
                </TableCell>
              )}
              {(onEdit || onDelete) && (
                <TableCell className="px-3 text-right whitespace-nowrap">
                  {onEdit && (
                    <Button variant="ghost" size="icon-sm" onClick={() => onEdit(word)} aria-label="Edit">
                      <Pencil />
                    </Button>
                  )}
                  {onDelete && (
                    <ConfirmButton
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Delete"
                      title="Delete this rule?"
                      description="The word will no longer be filtered."
                      confirmLabel="Delete"
                      onConfirm={() => onDelete(word.id)}
                    >
                      <Trash2 />
                    </ConfirmButton>
                  )}
                </TableCell>
              )}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    );
  }

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Word</TableHead>
          <TableHead>Action</TableHead>
          <TableHead>Options</TableHead>
          {showOwner && <TableHead>Scope</TableHead>}
          {(onEdit || onDelete) && <TableHead />}
        </TableRow>
      </TableHeader>
      <TableBody>
        {words.map((word) => (
          <TableRow key={word.id}>
            <TableCell className="font-medium">{word.word}</TableCell>
            <TableCell>
              <ActionBadge action={word.action} />
              {word.action === "replace" && (
                <span className="ml-2 text-xs text-muted-foreground">→ {word.replacementText || "[CENSORED]"}</span>
              )}
            </TableCell>
            <TableCell className="text-xs text-muted-foreground">
              {[word.exactMatch && "whole word", word.caseSensitive && "case sensitive"].filter(Boolean).join(", ") || "contains"}
            </TableCell>
            {showOwner && (
              <TableCell className="text-xs">
                {word.deviceId ? `${word.deviceName ?? "Device"} (${word.ownerUsername ?? "?"})` : <Badge variant="outline">Global</Badge>}
              </TableCell>
            )}
            {(onEdit || onDelete) && (
              <TableCell className="text-right whitespace-nowrap">
                {onEdit && (
                  <Button variant="ghost" size="icon-sm" onClick={() => onEdit(word)} aria-label="Edit">
                    <Pencil />
                  </Button>
                )}
                {onDelete && (
                  <ConfirmButton
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete"
                    title="Delete this rule?"
                    description="The word will no longer be filtered."
                    confirmLabel="Delete"
                    onConfirm={() => onDelete(word.id)}
                  >
                    <Trash2 />
                  </ConfirmButton>
                )}
              </TableCell>
            )}
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}

export { FilterTester };
