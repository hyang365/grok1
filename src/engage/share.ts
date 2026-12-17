// Shareable cards: a picture of your travel stats or a trip, drawn in the browser (no uploads),
// shared through the phone's share sheet when it can, otherwise downloaded as a PNG.

type Card = { kicker: string; title: string; stats?: [string, string][]; lines?: string[]; flags?: string[]; file: string };

const W = 1080;
const H = 1350;

function wrap(ctx: CanvasRenderingContext2D, text: string, max: number): string[] {
  const words = text.split(" ");
  const out: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (ctx.measureText(next).width > max && line) {
      out.push(line);
      line = w;
    } else line = next;
  }
  if (line) out.push(line);
  return out;
}

function draw(card: Card): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const ctx = c.getContext("2d")!;
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, "#00356b");
  g.addColorStop(1, "#286dc0");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#ffffff";
  const font = (size: number, weight = 700) => `${weight} ${size}px -apple-system, "Segoe UI", Roboto, Helvetica, Arial, sans-serif`;

  ctx.font = font(34, 600);
  ctx.globalAlpha = 0.8;
  ctx.fillText(card.kicker.toUpperCase(), 80, 140);
  ctx.globalAlpha = 1;
  ctx.font = font(84, 800);
  let y = 250;
  for (const line of wrap(ctx, card.title, W - 160).slice(0, 3)) {
    ctx.fillText(line, 80, y);
    y += 96;
  }

  if (card.stats?.length) {
    y += 30;
    const cols = Math.min(card.stats.length, 2);
    const colW = (W - 160) / cols;
    card.stats.forEach(([value, label], i) => {
      const x = 80 + (i % cols) * colW;
      const yy = y + Math.floor(i / cols) * 190;
      ctx.font = font(120, 800);
      ctx.fillText(value, x, yy + 110);
      ctx.font = font(36, 500);
      ctx.globalAlpha = 0.85;
      ctx.fillText(label, x, yy + 160);
      ctx.globalAlpha = 1;
    });
    y += Math.ceil(card.stats.length / cols) * 190 + 20;
  }

  if (card.lines?.length) {
    ctx.font = font(40, 500);
    for (const text of card.lines) {
      for (const line of wrap(ctx, text, W - 160).slice(0, 2)) {
        ctx.fillText(line, 80, y + 40);
        y += 54;
      }
      y += 10;
    }
  }

  if (card.flags?.length) {
    ctx.font = font(64, 400);
    const per = 12;
    card.flags.slice(0, 36).forEach((f, i) => ctx.fillText(f, 80 + (i % per) * 78, y + 80 + Math.floor(i / per) * 84));
  }

  ctx.font = font(40, 800);
  ctx.fillText("triptable", 80, H - 90);
  ctx.font = font(30, 500);
  ctx.globalAlpha = 0.8;
  ctx.fillText(location.host || "triptable.io", 80, H - 45);
  ctx.globalAlpha = 1;
  return c;
}

/** Shares (or downloads) the card. Returns what happened, for a toast. */
export async function shareCard(card: Card): Promise<string> {
  const canvas = draw(card);
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/png"));
  if (!blob) return "Couldn't make the image.";
  const file = new File([blob], `${card.file}.png`, { type: "image/png" });
  const nav = navigator as Navigator & { canShare?: (d: { files: File[] }) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], title: card.title });
      return "";
    } catch {
      return "";
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = file.name;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return "Image downloaded. Post it or send it to the group chat.";
}
