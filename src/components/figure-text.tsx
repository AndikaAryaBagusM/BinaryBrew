import { type MessageKey, type MessageParams, t } from "@/i18n";

// A sentence from id.json with one figure in it (a total, a time, a count):
// only the figure is set in mono, medium weight (Design §4.3), so the words
// keep the sans voice. `figure` names the placeholder that holds it.
export function FigureText({
  id,
  figure,
  params,
}: {
  id: MessageKey;
  figure: string;
  params: MessageParams;
}) {
  const [before, after = ""] = t(id, {
    ...params,
    [figure]: "\u0000",
  }).split("\u0000");
  return (
    <>
      {before}
      <span className="font-mono font-medium">{params[figure]}</span>
      {after}
    </>
  );
}
