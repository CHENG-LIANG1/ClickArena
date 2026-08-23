"use client";

import { ExternalLink, LoaderCircle } from "lucide-react";
import { useEffect, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import type { getMessages } from "@/lib/i18n";
import type { ArenaListing, LinkPreview } from "@/lib/types";
import { normalizeHttpUrlInput } from "@/lib/url";

type Copy = ReturnType<typeof getMessages>;

export function SubmissionModal({
  open,
  initialUrl,
  copy,
  onClose,
  onCreated,
  onNotice,
}: {
  open: boolean;
  initialUrl: string;
  copy: Copy;
  onClose: () => void;
  onCreated: (listing: ArenaListing) => void;
  onNotice: (message: string) => void;
}) {
  const [url, setUrl] = useState(initialUrl);
  const [title, setTitle] = useState("");
  const [creator, setCreator] = useState("");
  const [preview, setPreview] = useState<LinkPreview | null>(null);
  const [status, setStatus] = useState<"idle" | "preview" | "submit">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    const timer = window.setTimeout(() => {
      setUrl(initialUrl);
      setTitle("");
      setCreator("");
      setPreview(null);
      setError("");
      if (initialUrl) void loadPreview(initialUrl);
    }, 0);
    return () => window.clearTimeout(timer);
    // loadPreview intentionally uses the freshly provided initial URL.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialUrl]);

  async function loadPreview(value = url) {
    setStatus("preview");
    setError("");
    try {
      const normalizedUrl = normalizeHttpUrlInput(value).toString();
      setUrl(normalizedUrl);
      const response = await fetch("/api/links/preview", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url: normalizedUrl }),
      });
      const data = (await response.json()) as { preview?: LinkPreview; error?: string };
      if (!response.ok || !data.preview) throw new Error(data.error || "preview_failed");
      setPreview(data.preview);
      setTitle((current) => current || data.preview!.title);
      setCreator((current) => current || data.preview!.creatorHandle?.replace(/^@/, "") || "AI Creator");
    } catch {
      setError(copy.invalidUrl);
    } finally {
      setStatus("idle");
    }
  }

  async function submit() {
    if (!preview) {
      await loadPreview();
      return;
    }
    setStatus("submit");
    setError("");
    try {
      const response = await fetch("/api/listings", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ url, title, creatorName: creator }),
      });
      const data = (await response.json()) as { listing?: ArenaListing; error?: string };
      if (!response.ok || !data.listing) throw new Error(data.error || "submission_failed");
      onCreated(data.listing);
      onNotice(data.listing.approvedAt ? copy.autoApproved : copy.submitted);
      onClose();
    } catch {
      setError(copy.submitFailed);
    } finally {
      setStatus("idle");
    }
  }

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogContent className="submission-modal">
        <DialogHeader>
          <DialogTitle id="submission-title">{copy.modalTitle}</DialogTitle>
          <DialogDescription>{copy.modalBody}</DialogDescription>
        </DialogHeader>

        <label>
          <span>URL</span>
          <div className="url-review-row">
            <Input
              type="text"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              placeholder="https://"
            />
            <Button variant="outline" type="button" onClick={() => void loadPreview()} disabled={status !== "idle"}>
              {status === "preview" ? <LoaderCircle className="spin" /> : <ExternalLink />}
              {copy.previewing.replace("…", "")}
            </Button>
          </div>
        </label>

        {preview && (
          <div className="preview-summary">
            <strong>{preview.title}</strong>
            <span>{preview.platform} · {preview.type}</span>
            <small>{preview.canonicalUrl}</small>
          </div>
        )}

        <div className="submission-fields">
          <label>
            <span>{copy.titleLabel}</span>
            <Input value={title} onChange={(event) => setTitle(event.target.value)} placeholder={copy.titlePlaceholder} />
          </label>
          <label>
            <span>{copy.creatorLabel}</span>
            <Input value={creator} onChange={(event) => setCreator(event.target.value)} placeholder={copy.creatorPlaceholder} />
          </label>
        </div>

        {error && <p className="form-error" role="alert">{error}</p>}
        <DialogFooter className="modal-actions">
          <Button variant="outline" type="button" onClick={onClose}>{copy.cancel}</Button>
          <Button type="button" onClick={() => void submit()} disabled={status !== "idle" || !url || !title || !creator}>
            {status === "submit" && <LoaderCircle className="spin" />}
            {status === "submit" ? copy.submitting : copy.confirmSubmit}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
