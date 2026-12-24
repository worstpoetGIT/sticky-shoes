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

/** Two in a row, all the same size, also a last one by itself */
export function placed(order: string[], width: number, height: number, gap: number) {
  const half = (width - gap) / 2;
  const boxes: Record<string, Box> = Object.fromEntries(
    order.map((id, index) => [id, { x: (index % 2) * (half + gap), y: Math.floor(index / 2) * (height + gap), width: half }]),
  );
  return { boxes, height: Math.max(0, Math.ceil(order.length / 2) * (height + gap) - gap) };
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
