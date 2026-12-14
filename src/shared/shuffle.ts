// Fisher-Yates: put one random item in each remaining slot.
export function shuffle<T>(items: T[]) {
  for (let index = items.length - 1; index > 0; index--) {
    const other = Math.floor(Math.random() * (index + 1))
    const item = items[index] as T
    items[index] = items[other] as T
    items[other] = item
  }

  return items
}
