"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Download, Info, Pencil, Plus, RotateCw } from "lucide-react";
import { type FormEvent, useState } from "react";
import { Button } from "@/components/button";
import { TextField } from "@/components/field";
import { Modal } from "@/components/modal";
import { t } from "@/i18n";
import { api, type ApiResult, type Json } from "@/lib/api-client";
import { formatDate } from "@/lib/time";
import type { QrCode } from "@/modules/menu/service";
import {
  ConfirmDialog,
  Notice,
  PageBody,
  PageHead,
  SwitchRow,
  Tag,
  useSignedOutGuard,
} from "../owner-ui";

export type QrCodeData = Json<QrCode>;

const QR_QUERY = ["owner", "qr-tokens"] as const;

type Dialog =
  | { kind: "add" }
  | { kind: "edit"; code: QrCodeData }
  | { kind: "rotate"; code: QrCodeData }
  | null;

// O-16 (FR-OW-09): one card per code with its preview, URL, PNG download,
// "Ganti token" (asked once more) and "Ubah" (label, on or off).
export function QrScreen({ initial }: { initial: QrCodeData[] }) {
  const queryClient = useQueryClient();
  const signedOut = useSignedOutGuard();
  const [dialog, setDialog] = useState<Dialog>(null);
  const [done, setDone] = useState<string | null>(null);
  const rotate = useSubmit();

  const { data: codes } = useQuery({
    queryKey: QR_QUERY,
    queryFn: async () => {
      const result = await api<{ codes: QrCodeData[] }>("/api/owner/qr-tokens");
      if (signedOut(result)) return initial;
      if (!result.ok) throw new Error(result.error.message);
      return result.data.codes;
    },
    initialData: initial,
  });

  function open(next: Dialog) {
    setDone(null);
    rotate.reset();
    setDialog(next);
  }

  async function finish(message: string) {
    await queryClient.invalidateQueries({ queryKey: QR_QUERY });
    setDialog(null);
    setDone(message);
  }

  async function rotateToken(code: QrCodeData) {
    const result = await rotate.submit(() =>
      api(`/api/owner/qr-tokens/${code.id}/rotate`, { method: "POST" }),
    );
    if (result) await finish(t("owner.qrRotated", { label: code.label }));
  }

  return (
    <PageBody>
      <PageHead title={t("owner.qrTitle")} subtitle={t("owner.qrSubtitle")}>
        <Button
          icon={<Plus aria-hidden="true" />}
          onClick={() => open({ kind: "add" })}
        >
          {t("owner.qrAdd")}
        </Button>
      </PageHead>
      {done && <Notice tone="success">{done}</Notice>}

      {codes.length === 0 ? (
        <p className="rounded-card bg-surface p-6 text-owner-body text-ink-muted shadow-card">
          {t("owner.qrEmpty")}
        </p>
      ) : (
        <ul
          aria-label={t("owner.qrTitle")}
          className="grid grid-cols-[repeat(auto-fill,minmax(15rem,1fr))] gap-4"
        >
          {codes.map((code) => (
            <li key={code.id}>
              <QrCard
                code={code}
                onEdit={() => open({ kind: "edit", code })}
                onRotate={() => open({ kind: "rotate", code })}
              />
            </li>
          ))}
        </ul>
      )}

      <div className="flex gap-3 rounded-card bg-info-soft px-4 py-3.5">
        <Info
          aria-hidden="true"
          size={20}
          className="mt-0.5 shrink-0 text-info"
        />
        <div>
          <p className="text-body font-semibold text-ink">
            {t("owner.qrPrintTitle")}
          </p>
          <p className="text-caption text-ink-muted">
            {t("owner.qrPrintBody")}
          </p>
        </div>
      </div>

      {dialog?.kind === "rotate" && (
        <ConfirmDialog
          title={t("owner.qrRotateTitle", { label: dialog.code.label })}
          body={t("owner.qrRotateBody", { label: dialog.code.label })}
          confirmLabel={t("owner.qrRotate")}
          confirmIcon={<RotateCw aria-hidden="true" />}
          busy={rotate.busy}
          failure={rotate.failure}
          onConfirm={() => void rotateToken(dialog.code)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "add" && (
        <QrDialog
          onClose={() => setDialog(null)}
          onDone={(label) => finish(t("owner.qrAddedDone", { label }))}
        />
      )}
      {dialog?.kind === "edit" && (
        <QrDialog
          code={dialog.code}
          onClose={() => setDialog(null)}
          onDone={(label) => finish(t("owner.qrSaved", { label }))}
        />
      )}
    </PageBody>
  );
}

function QrCard({
  code,
  onEdit,
  onRotate,
}: {
  code: QrCodeData;
  onEdit: () => void;
  onRotate: () => void;
}) {
  return (
    <article
      aria-label={code.label}
      className="flex h-full flex-col gap-3 rounded-card bg-surface p-5 shadow-card"
    >
      <svg
        role="img"
        aria-label={t("owner.qrPreview", { label: code.label })}
        viewBox={`0 0 ${code.preview.size} ${code.preview.size}`}
        shapeRendering="crispEdges"
        className={
          code.isActive
            ? "mx-auto aspect-square w-full max-w-48 text-brand"
            : "mx-auto aspect-square w-full max-w-48 text-ink-muted"
        }
      >
        <path d={code.preview.path} fill="currentColor" />
      </svg>
      <div className="flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-label text-ink">
          {code.label}
        </h2>
        {code.isActive ? (
          <Tag tone="success">{t("owner.active")}</Tag>
        ) : (
          <Tag tone="expired">{t("owner.inactive")}</Tag>
        )}
        <button
          type="button"
          aria-label={t("owner.qrEditFor", { label: code.label })}
          title={t("owner.qrEdit")}
          onClick={onEdit}
          className="focus-ring -mr-2 flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full text-brand active:bg-surface-sunken"
        >
          <Pencil aria-hidden="true" size={20} />
        </button>
      </div>
      <p className="font-mono text-caption break-all text-ink">{code.url}</p>
      <p className="text-caption text-ink-muted">
        {code.rotatedAt
          ? t("owner.qrRotatedAt", {
              date: formatDate(new Date(code.rotatedAt)),
            })
          : t("owner.qrCreated", {
              date: formatDate(new Date(code.createdAt)),
            })}
      </p>
      <div className="mt-auto flex flex-col gap-2">
        <a
          href={`/api/owner/qr-tokens/${code.id}/png`}
          download
          aria-label={t("owner.qrDownloadFor", { label: code.label })}
          className="focus-ring inline-flex h-12 items-center justify-center gap-2 rounded-full border-[1.5px] border-border-strong bg-surface px-5 text-label text-brand active:bg-surface-sunken"
        >
          <Download aria-hidden="true" size={20} />
          {t("owner.qrDownload")}
        </a>
        <Button
          variant="ghost"
          icon={<RotateCw aria-hidden="true" />}
          aria-label={t("owner.qrRotateFor", { label: code.label })}
          onClick={onRotate}
        >
          {t("owner.qrRotate")}
        </Button>
      </div>
    </article>
  );
}

// "Tambah kode QR" and "Ubah": the label and whether the code works.
function QrDialog({
  code,
  onClose,
  onDone,
}: {
  code?: QrCodeData;
  onClose: () => void;
  onDone: (label: string) => Promise<void>;
}) {
  const [label, setLabel] = useState(code?.label ?? "");
  const [isActive, setIsActive] = useState(code?.isActive ?? true);
  const [labelError, setLabelError] = useState<string | null>(null);
  const { busy, failure, submit } = useSubmit();

  async function save() {
    const trimmed = label.trim();
    setLabelError(trimmed ? null : t("owner.nameRequired"));
    if (!trimmed) return;
    const result = await submit(() =>
      code
        ? api(`/api/owner/qr-tokens/${code.id}`, {
            method: "PATCH",
            body: { label: trimmed, isActive },
          })
        : api("/api/owner/qr-tokens", {
            method: "POST",
            body: { label: trimmed, isActive },
          }),
    );
    if (result) await onDone(trimmed);
  }

  const title = code
    ? t("owner.qrEditFor", { label: code.label })
    : t("owner.qrAdd");
  return (
    <Modal title={title} width="w-120" onClose={onClose}>
      <form
        noValidate
        onSubmit={(event: FormEvent) => {
          event.preventDefault();
          void save();
        }}
        className="flex flex-col gap-4 px-6 pt-4 pb-6"
      >
        {failure && <Notice tone="danger">{failure}</Notice>}
        <TextField
          label={t("owner.qrLabel")}
          placeholder={t("owner.qrLabelPlaceholder")}
          value={label}
          maxLength={40}
          autoComplete="off"
          error={labelError}
          onChange={(event) => setLabel(event.target.value)}
        />
        <SwitchRow
          label={t("owner.active")}
          help={t("owner.qrActiveHelp")}
          checked={isActive}
          onChange={setIsActive}
        />
        <Button
          type="submit"
          loading={busy}
          icon={<Check aria-hidden="true" />}
          className="mt-2 w-full"
        >
          {code ? t("owner.save") : t("owner.qrAdd")}
        </Button>
      </form>
    </Modal>
  );
}

function useSubmit() {
  const signedOut = useSignedOutGuard();
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  async function submit<T>(
    request: () => Promise<ApiResult<T>>,
  ): Promise<T | null> {
    setBusy(true);
    setFailure(null);
    const result = await request();
    if (signedOut(result)) return null;
    setBusy(false);
    if (!result.ok) {
      setFailure(result.error.message);
      return null;
    }
    return result.data;
  }
  return { busy, failure, submit, reset: () => setFailure(null) };
}
