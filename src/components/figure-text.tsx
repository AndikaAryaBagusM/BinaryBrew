import { Fragment } from "react";
import { type MessageKey, type MessageParams, t } from "@/i18n";

// A sentence from id.json with figures in it (a total, a time, a count):
// only the figures are set in mono, medium weight (Design §4.3), so the words
// keep the sans voice. `figure` names the placeholder (or placeholders) that
// hold them; other placeholders stay in the sans.
export function FigureText({
  id,
  figure,
  params,
}: {
  id: MessageKey;
  figure: string | readonly string[];
  params: MessageParams;
}) {
  const names = typeof figure === "string" ? [figure] : figure;
  const marked: MessageParams = { ...params };
  names.forEach((name, index) => {
    marked[name] = `\u0000${index}\u0000`;
  });
  // split() with a capture group: text at even indexes, figure numbers at odd.
  const parts = t(id, marked).split(/\u0000(\d+)\u0000/);
  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 0 ? (
          <Fragment key={index}>{part}</Fragment>
        ) : (
          <span key={index} className="font-mono font-medium">
            {params[names[Number(part)]!]}
          </span>
        ),
      )}
    </>
  );
}
