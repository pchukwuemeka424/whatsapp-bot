"use client";

import { useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Copy,
  Layers,
  Pencil,
  Plus,
  Save,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmButton } from "@/components/confirm-button";
import { TemplatesEmptyArt } from "@/components/templates-art";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { apiFetch, errorMessage } from "@/lib/client/api";
import { formatDate } from "@/lib/format";
import type { MessageTemplateDTO } from "@/lib/types";

const SORTS = [
  { value: "all", label: "All Templates" },
  { value: "az", label: "Name A–Z" },
  { value: "za", label: "Name Z–A" },
  { value: "oldest", label: "Oldest first" },
] as const;

type SortValue = (typeof SORTS)[number]["value"];

const fieldClassName =
  "h-11 rounded-xl border-border/80 bg-background px-3.5 text-sm shadow-none placeholder:text-muted-foreground/80";

function UpdatedLabel({ value }: { value: string }) {
  return (
    <p className="mt-2 text-xs text-muted-foreground" suppressHydrationWarning>
      Updated {formatDate(value)}
    </p>
  );
}

export function TemplatesManager({ initialItems }: { initialItems: MessageTemplateDTO[] }) {
  const nameRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState(initialItems);
  const [name, setName] = useState("");
  const [body, setBody] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [sort, setSort] = useState<SortValue>("all");
  const [busy, setBusy] = useState(false);

  const visible = useMemo(() => {
    const next = [...items];
    if (sort === "az") next.sort((a, b) => a.name.localeCompare(b.name));
    else if (sort === "za") next.sort((a, b) => b.name.localeCompare(a.name));
    else if (sort === "oldest") next.sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));
    else next.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
    return next;
  }, [items, sort]);

  const sortLabel = SORTS.find((item) => item.value === sort)?.label ?? "All Templates";
  const editing = Boolean(editingId);

  function resetForm() {
    setName("");
    setBody("");
    setEditingId(null);
  }

  function focusCreate() {
    resetForm();
    nameRef.current?.focus();
    nameRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function startEdit(item: MessageTemplateDTO) {
    setEditingId(item.id);
    setName(item.name);
    setBody(item.body);
    nameRef.current?.focus();
    nameRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      if (editingId) {
        const data = await apiFetch<{ item: MessageTemplateDTO }>(`/api/templates/${editingId}`, {
          method: "PATCH",
          body: { name, body },
        });
        setItems((current) => current.map((item) => (item.id === editingId ? data.item : item)));
        toast.success("Template updated");
      } else {
        const data = await apiFetch<{ item: MessageTemplateDTO }>("/api/templates", { body: { name, body } });
        setItems((current) => [data.item, ...current]);
        toast.success("Template saved");
      }
      resetForm();
    } catch (error) {
      toast.error(errorMessage(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await apiFetch(`/api/templates/${id}`, { method: "DELETE" });
      setItems((current) => current.filter((item) => item.id !== id));
      if (editingId === id) resetForm();
      toast.success("Template deleted");
    } catch (error) {
      toast.error(errorMessage(error));
    }
  }

  async function copy(item: MessageTemplateDTO) {
    try {
      await navigator.clipboard.writeText(item.body);
      toast.success("Template copied");
    } catch {
      toast.error("Could not copy this template");
    }
  }

  return (
    <div className="grid items-stretch gap-5 lg:grid-cols-[minmax(300px,400px)_minmax(0,1fr)]">
      <section className="h-fit overflow-hidden rounded-2xl border border-border/80 bg-card p-5 shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="mb-5 flex items-start gap-3">
          <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
            <Layers className="size-4.5" />
          </span>
          <div>
            <h2 className="text-base font-semibold">{editing ? "Edit Template" : "Create New Template"}</h2>
            <p className="mt-1 text-sm leading-5 text-muted-foreground">Reusable text for sending and scheduling.</p>
          </div>
        </div>
        <form onSubmit={save} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="tpl-name">
              Name <span className="text-destructive">*</span>
            </Label>
            <Input
              ref={nameRef}
              id="tpl-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Welcome Message"
              required
              maxLength={80}
              className={fieldClassName}
            />
          </div>
          <div className="grid gap-2">
            <Label htmlFor="tpl-body">
              Message <span className="text-destructive">*</span>
            </Label>
            <Textarea
              id="tpl-body"
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Type your message here..."
              rows={7}
              required
              maxLength={4096}
              className="min-h-[168px] rounded-xl border-border/80 bg-background px-3.5 py-3 text-sm shadow-none placeholder:text-muted-foreground/80"
            />
          </div>
          <div className="grid gap-2">
            <Button type="submit" disabled={busy} className="h-11 w-full rounded-xl text-sm">
              <Save />
              {busy ? "Saving..." : editing ? "Save Changes" : "Save Template"}
            </Button>
            {editing ? (
              <Button type="button" variant="outline" className="h-10 w-full rounded-xl" onClick={resetForm}>
                Cancel edit
              </Button>
            ) : null}
          </div>
        </form>
      </section>

      <section className="flex min-h-[28rem] flex-col overflow-hidden rounded-2xl border border-border/80 bg-card shadow-[0_1px_2px_rgba(16,24,40,0.04)]">
        <div className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-sky-500/10 text-sky-600">
              <Bookmark className="size-4.5" />
            </span>
            <h2 className="text-base font-semibold">Saved Templates</h2>
          </div>
          <Select value={sort} onValueChange={(next) => setSort((next as SortValue) || "all")}>
            <SelectTrigger
              aria-label="Sort templates"
              className="h-9 rounded-full border-border/80 bg-background px-3"
            >
              <SelectValue>{sortLabel}</SelectValue>
            </SelectTrigger>
            <SelectContent align="end" alignItemWithTrigger={false}>
              {SORTS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-3 px-6 pb-10 text-center">
            <TemplatesEmptyArt />
            <p className="text-lg font-semibold">No templates yet</p>
            <p className="max-w-md text-sm leading-6 text-muted-foreground">
              Save a reply you send often, then insert it from the Send tab.
            </p>
            <Button
              type="button"
              variant="outline"
              className="mt-1 h-10 rounded-full border-primary/30 px-4 text-primary hover:bg-primary/5 hover:text-primary"
              onClick={focusCreate}
            >
              <Plus />
              Create Your First Template
            </Button>
          </div>
        ) : (
          <div className="grid gap-3 px-4 pb-4">
            {visible.map((item) => (
              <article
                key={item.id}
                className="rounded-xl border border-border/70 bg-background/60 p-4 transition-colors hover:bg-muted/40"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium">{item.name}</p>
                    <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
                      {item.body}
                    </p>
                    <UpdatedLabel value={item.updatedAt} />
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button type="button" variant="ghost" size="icon-sm" aria-label={`Copy ${item.name}`} onClick={() => copy(item)}>
                      <Copy />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Edit ${item.name}`}
                      onClick={() => startEdit(item)}
                    >
                      <Pencil />
                    </Button>
                    <ConfirmButton
                      variant="ghost"
                      size="sm"
                      title="Delete this template?"
                      description="Scheduled messages keep their own copy of the text."
                      confirmLabel="Delete"
                      onConfirm={() => remove(item.id)}
                    >
                      Delete
                    </ConfirmButton>
                  </div>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
