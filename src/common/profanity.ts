const blockedWords = [
  'bazdmeg',
  'fasz',
  'geci',
  'kurva',
  'picsa',
  'seggfej',
  'shit',
  'fuck',
];

const normalizedWords = blockedWords.map((word) =>
  word.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('hu'),
);

export function containsProfanity(value: string): boolean {
  const normalized = value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLocaleLowerCase('hu');
  return normalizedWords.some((word) => normalized.includes(word));
}
