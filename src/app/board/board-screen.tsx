"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bell, Coffee, QrCode, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { BrandWordmark } from "@/components/brand-wordmark";
import { FigureText } from "@/components/figure-text";
import { t } from "@/i18n";
import {
  BOARD_LIMITS,
  boardTiles,
  formatBoardNumber,
  newlyReady,
} from "@/lib/board";
import { useCurrentSecond } from "@/lib/clock";
import { cn } from "@/lib/cn";
import { formatTime } from "@/lib/time";
import { useEventStream } from "@/lib/use-event-stream";
import type { Board } from "@/modules/orders/service";

// T-01 (Figma 17:2 default, 17:69 empty, 17:100 reconnecting): Preparing on
// the left, Ready on the right in a brighter panel. Live over SSE with a 10 s
// poll as the safety net; when the stream drops, the numbers stay and a
// "Menyambung ulang…" pill shows until it is back. R-04: the board's deep
// indigo carries the motif (never behind the tiles); the numbers are the
// logo's mono in bold, the TV-only exception for reading at 5 m (Design
// §4.3). A number that enters Ready is stamped once and framed for 5 s.

const BOARD_KEY = ["board"];
const HIGHLIGHT_MS = 5_000;

async function fetchBoard(): Promise<Board> {
  const response = await fetch("/api/public/board", { cache: "no-store" });
  if (!response.ok) throw new Error(`board: ${response.status}`);
  return (await response.json()).data;
}

export function BoardScreen({ initial }: { initial: Board }) {
  const queryClient = useQueryClient();
  const second = useCurrentSecond();
  const [glowing, setGlowing] = useState<ReadonlySet<number>>(new Set());

  // Numbers already in Ready; anything new in a fetch glows for 5 s.
  const seen = useRef(new Set(initial.ready));
  const timers = useRef(new Set<ReturnType<typeof setTimeout>>());
  useEffect(() => {
    const pending = timers.current;
    return () => {
      for (const id of pending) clearTimeout(id);
    };
  }, []);

  function glow(numbers: number[]) {
    setGlowing((current) => new Set([...current, ...numbers]));
    const id = setTimeout(() => {
      timers.current.delete(id);
      setGlowing((current) => {
        const next = new Set(current);
        for (const number of numbers) next.delete(number);
        return next;
      });
    }, HIGHLIGHT_MS);
    timers.current.add(id);
  }

  const { data: board, isError } = useQuery({
    queryKey: BOARD_KEY,
    queryFn: async () => {
      const board = await fetchBoard();
      const entered = newlyReady(seen.current, board.ready);
      seen.current = new Set(board.ready);
      if (entered.length > 0) glow(entered);
      return board;
    },
    initialData: initial,
    refetchInterval: 10_000,
  });
  const { lost } = useEventStream(
    "/api/stream/board",
    ["change", "sync"],
    () => {
      void queryClient.invalidateQueries({ queryKey: BOARD_KEY });
    },
  );

  const empty = board.preparing.length === 0 && board.ready.length === 0;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-board-bg text-board-text">
      {/* The motif at board scale, behind the header and the numbers only:
          not behind the footer hint, and not on the calm empty screen. */}
      <div
        className={cn(
          "flex min-h-0 flex-1 flex-col gap-8 px-[3.75vw] pt-12 pb-6",
          !empty && "motif [--motif-opacity:0.05] [--motif-size:192px_160px]",
        )}
      >
        <header className="flex items-center gap-6">
          <BrandWordmark size="l" theme="dark" />
          <h1 className="text-board-heading text-board-text-muted">
            {t("board.title")}
          </h1>
          <span className="flex-1" />
          {(lost || isError) && (
            <p
              role="status"
              className="flex items-center gap-3 rounded-full bg-board-tile px-5 py-3 text-board-hint text-board-preparing"
            >
              <WifiOff aria-hidden="true" className="size-7" />
              {t("board.reconnecting")}
            </p>
          )}
          <p className="font-mono text-board-heading font-medium">
            {second === null ? null : formatTime(new Date(second * 1000))}
          </p>
        </header>

        {empty ? (
          <main className="flex min-h-0 flex-1 flex-col items-center justify-center gap-5 text-center">
            {/* A calm screen with the shop's name (Design §7, T-01): the
              lock-up at board scale, clear space of a quarter badge. */}
            <div className="mb-[2.5vw]">
              <BrandWordmark size="xl" theme="dark" />
            </div>
            <h2 className="text-board-heading">{t("board.empty")}</h2>
            <p className="text-board-hint text-board-text-muted">
              {t("board.emptyHint")}
            </p>
          </main>
        ) : (
          <main className="grid min-h-0 flex-1 grid-cols-[756fr_964fr] gap-14">
            <section
              aria-labelledby="board-preparing"
              className="flex min-h-0 flex-col gap-6 bg-board-bg"
            >
              <h2
                id="board-preparing"
                className="flex items-center gap-4 text-board-heading"
              >
                <Coffee aria-hidden="true" className="size-[1em] shrink-0" />
                {t("board.preparing")}
              </h2>
              <Tiles
                numbers={board.preparing}
                limit={BOARD_LIMITS.preparing}
                kind="preparing"
                glowing={glowing}
              />
            </section>
            <section
              aria-labelledby="board-ready"
              className="flex min-h-0 flex-col gap-6 rounded-sheet border-2 border-board-ready bg-board-bg p-8"
            >
              <h2
                id="board-ready"
                className="flex items-center gap-4 text-board-title text-board-ready"
              >
                <Bell aria-hidden="true" className="size-[0.8em] shrink-0" />
                {t("board.ready")}
              </h2>
              <Tiles
                numbers={board.ready}
                limit={BOARD_LIMITS.ready}
                kind="ready"
                glowing={glowing}
              />
            </section>
          </main>
        )}
      </div>
      <footer className="flex items-center gap-4 px-[3.75vw] pb-10 text-board-hint text-board-text-muted">
        <QrCode aria-hidden="true" className="size-8 shrink-0" />
        {t("board.footer")}
      </footer>
    </div>
  );
}

function Tiles({
  numbers,
  limit,
  kind,
  glowing,
}: {
  numbers: readonly number[];
  limit: number;
  kind: "preparing" | "ready";
  glowing: ReadonlySet<number>;
}) {
  const ready = kind === "ready";
  const { shown, more } = boardTiles(numbers, limit);
  // One background per state: cn() does not resolve conflicting classes.
  const tile = "flex items-center justify-center rounded-key";
  const tileBg = ready ? "bg-board-ready-tile" : "bg-board-tile";
  return (
    <ol
      className={cn(
        "grid min-h-0 flex-1 gap-6",
        ready
          ? "grid-cols-[repeat(2,16.5vw)] grid-rows-3"
          : "grid-cols-[repeat(3,12.3vw)] grid-rows-4",
      )}
    >
      {shown.map((number) => (
        <li
          key={number}
          className={cn(
            tile,
            "font-mono font-bold",
            ready ? "text-board-number" : "text-board-number-s",
            // Entering Ready: the tile turns amber with an indigo number for
            // 5 s and is stamped once, the board's one moment.
            glowing.has(number)
              ? "bg-board-ready text-board-bg motion-safe:animate-stamp"
              : cn(tileBg, ready ? "text-board-ready" : "text-board-preparing"),
          )}
        >
          {formatBoardNumber(number)}
        </li>
      ))}
      {more > 0 && (
        <li
          className={cn(
            tile,
            tileBg,
            "text-board-heading text-board-text-muted",
          )}
        >
          <span>
            <FigureText id="board.more" figure="n" params={{ n: more }} />
          </span>
        </li>
      )}
    </ol>
  );
}
