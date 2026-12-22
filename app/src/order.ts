// Where the cards of a page go. Sums only, so that it can be tested without a phone.

export type Box = { x: number; y: number; width: number };

/** The saved order, with cards it does not know put after the one they normally follow */
export function arranged(saved: string[] | undefined, normal: string[]): string[] {
  const order = [...new Set(saved ?? [])].filter((id) => normal.includes(id));
  normal.forEach((id, index) => {
    if (!order.includes(id)) order.splice(index ? order.indexOf(normal[index - 1]) + 1 : 0, 0, id);
  });
  return order;
}

/** A small card shares its row with a small one right after it, and fills the row when there is none */
export function placed(order: string[], small: (id: string) => boolean, width: number, height: number, gap: number) {
  const boxes: Record<string, Box> = {};
  const half = (width - gap) / 2;
  let row = 0;
  for (let index = 0; index < order.length; index++, row++) {
    const y = row * (height + gap);
    const [id, next] = [order[index], order[index + 1]];
    if (small(id) && next !== undefined && small(next)) {
      boxes[id] = { x: 0, y, width: half };
      boxes[next] = { x: half + gap, y, width: half };
      index++;
    } else boxes[id] = { x: 0, y, width };
  }
  return { boxes, height: Math.max(0, row * (height + gap) - gap) };
}

/** The order once `id` is held with its middle at this point: it takes the place of the card under it */
export function movedTo(order: string[], id: string, boxes: Record<string, Box>, height: number, x: number, y: number): string[] {
  const under = order.find((other) => {
    const box = boxes[other];
    return other !== id && x >= box.x && x <= box.x + box.width && y >= box.y && y <= box.y + height;
  });
  return under === undefined ? order : moved(order, id, order.indexOf(under));
}

export function moved(order: string[], id: string, to: number): string[] {
  const rest = order.filter((other) => other !== id);
  rest.splice(to, 0, id);
  return rest;
}
