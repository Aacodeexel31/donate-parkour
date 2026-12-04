export const WORLD_TRANSITION_START = 0.30;
export const WORLD_TRANSITION_END = 110 / 128;

export function worldBlendForProgress(progress) {
  const t = Math.max(0, Math.min(1, (progress - WORLD_TRANSITION_START) /
    (WORLD_TRANSITION_END - WORLD_TRANSITION_START)));
  return t * t * (3 - 2 * t);
}

function parseTable(text, delimiter) {
  const rows = [];
  let row = [], field = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === '"') {
      if (quoted && text[i + 1] === '"') { field += '"'; i++; }
      else quoted = !quoted;
    } else if (!quoted && ch === delimiter) {
      row.push(field); field = '';
    } else if (!quoted && (ch === '\n' || ch === '\r')) {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += ch;
  }
  if (quoted) throw new Error('В CSV не закрыта кавычка. Сохрани файл заново.');
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows;
}

export function parseDonationCsv(input) {
  const text = input.replace(/^\uFEFF/, '');
  const firstLine = text.split(/\r?\n/, 1)[0];
  const delimiter = firstLine.includes(';') ? ';' : firstLine.includes('\t') ? '\t' : ',';
  const rows = parseTable(text, delimiter).filter(row =>
    row.some(value => value.trim()) && !row[0].trim().startsWith('#'));
  if (!rows.length) throw new Error('CSV пуст.');
  const headers = rows.shift().map(value => value.trim().toLowerCase());
  const find = names => headers.findIndex(value => names.includes(value));
  const nameColumn = find(['username', 'nickname', 'nick', 'name', 'ник', 'никнейм']);
  const amountColumn = find(['amount', 'sum', 'сумма']);
  const currencyColumn = find(['currency', 'валюта']);
  const anonymousColumn = find(['is_anonymous', 'anonymous', 'аноним']);
  const idColumn = find(['id']);
  if (nameColumn < 0 || amountColumn < 0 || currencyColumn < 0)
    throw new Error('В CSV нужны колонки username, amount и currency.');
  const records = rows.map((row, i) => {
    const amount = (row[amountColumn] || '').replace(/[\s\u00a0\u202f]/g, '').replace(',', '.');
    const currency = (row[currencyColumn] || '').trim().toUpperCase();
    if (!/^\d+(?:\.\d+)?$/.test(amount) || !Number.isFinite(Number(amount)) || Number(amount) <= 0 || !currency)
      throw new Error('Проверь сумму и валюту в строке ' + (i + 2) + '.');
    const anonymous = ['1', 'true', 'yes'].includes((row[anonymousColumn] || '').trim().toLowerCase());
    const result = { name: anonymous ? 'Аноним' : (row[nameColumn] || '').trim() || 'Аноним', amount, currency };
    if (idColumn >= 0 && row[idColumn]) result.id = row[idColumn].trim();
    return result;
  });
  if (!records.length) throw new Error('В CSV нет донатов.');
  return records;
}

export function validStoredDonations(records) {
  return Array.isArray(records) && records.length > 0 && records.every(record =>
    record && typeof record.name === 'string' && typeof record.currency === 'string' &&
    typeof record.amount === 'string' && Number.isFinite(Number(record.amount)) && Number(record.amount) > 0);
}
