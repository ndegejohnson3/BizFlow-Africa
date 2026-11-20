let counter = 0;

export function genId(prefix: string = ''): string {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 10);
  const time = Date.now().toString(36);
  return `${prefix}${time}${rand}${counter}`;
}
